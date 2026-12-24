import UIKit
import WebKit

final class Controller: UIViewController, WKNavigationDelegate {
    var web: WKWebView!
    let site = "https://politicodigitale.eu/"
    let dir = FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0]
    var routes = (try! String(contentsOf: Bundle.main.url(forResource:"routes",withExtension:"txt")!,encoding:.utf8)).split(separator:"\n").map(String.init)
    let probe = try! String(contentsOf:Bundle.main.url(forResource:"layout",withExtension:"js")!,encoding:.utf8)
    var results = [Any]()
    var step = 0
    var waiting = false
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .white
        web = WKWebView(frame:.zero)
        web.navigationDelegate = self
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let g = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([web.leadingAnchor.constraint(equalTo:g.leadingAnchor),web.trailingAnchor.constraint(equalTo:g.trailingAnchor),web.topAnchor.constraint(equalTo:g.topAnchor),web.bottomAnchor.constraint(equalTo:g.bottomAnchor)])
        DispatchQueue.main.asyncAfter(deadline:.now()+0.4){self.nextPage()}
    }
    func nextPage(){
        if step>=routes.count{
            try? String(results.count).write(to:dir.appendingPathComponent("complete.txt"),atomically:true,encoding:.utf8)
            return
        }
        let n=step
        let slug=routes[n]
        waiting=true
        web.load(URLRequest(url:URL(string:site+(slug=="index" ? "" : slug))!))
        DispatchQueue.main.asyncAfter(deadline:.now()+32) {
            if self.step==n {self.waiting=false;self.step+=1;self.nextPage()}
        }
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        guard waiting,webView.url?.host=="politicodigitale.eu" else{return}
        waiting=false
        let n=step
        let slug=routes[n]
        web.evaluateJavaScript("document.querySelector('#consenso[open] #consenso-no')?.click();true"){_,_ in
            DispatchQueue.main.asyncAfter(deadline:.now()+1.2){
                guard n==self.step else{return}
                self.web.evaluateJavaScript("JSON.stringify("+self.probe+")"){value,error in
                    guard n==self.step else{return}
                    if let str=value as? String, let obj=try? JSONSerialization.jsonObject(with:Data(str.utf8)){
                        self.results.append(obj)
                        let data=try? JSONSerialization.data(withJSONObject:self.results)
                        try? data?.write(to:self.dir.appendingPathComponent("ios-pages.json"),options:.atomic)
                    } else if let err=error {
                        try? err.localizedDescription.write(to:self.dir.appendingPathComponent("error.txt"),atomically:true,encoding:.utf8)
                    }
                    self.capture(slug){
                        if slug=="index" || slug=="partecipa" {
                            let action = slug=="index" ? "document.getElementById('turno').click();document.querySelector('#age').value='baby';document.querySelector('#age').dispatchEvent(new Event('input'));true" : "document.querySelector('#proposta-immagine').scrollIntoView({block:'center'});true"
                            self.web.evaluateJavaScript(action){_,_ in
                                DispatchQueue.main.asyncAfter(deadline:.now()+1){
                                    self.capture(slug+"-action"){self.finish(n)}
                                }
                            }
                        } else { self.finish(n) }
                    }
                }
            }
        }
    }
    func capture(_ slug:String,done:@escaping ()->Void){
        if slug=="index-action" {
            web.evaluateJavaScript("JSON.stringify(['endtime','trip'].map(id=>{const t=document.getElementById(id).getBoundingClientRect();return [t.left,t.top,t.right,t.bottom]}))"){value,_ in
                if let s=value as? String {try? s.write(to:self.dir.appendingPathComponent("ios-controls.json"),atomically:true,encoding:.utf8)}
            }
        }
        let config=WKSnapshotConfiguration()
        config.snapshotWidth=NSNumber(value:Double(web.bounds.width/UIScreen.main.scale)*1.5)
        web.takeSnapshot(with:config){img,_ in
            if let pic=img?.jpegData(compressionQuality:0.9){
                try? pic.write(to:self.dir.appendingPathComponent("ios-"+slug+".jpg"))
            }
            done()
        }
    }
    func finish(_ n:Int){if step==n {step+=1;nextPage()}}
}
class AppDelegate:UIResponder,UIApplicationDelegate {
    var window:UIWindow?
    func application(_ application:UIApplication,didFinishLaunchingWithOptions options:[UIApplication.LaunchOptionsKey:Any]?=nil)->Bool {
        let w=UIWindow(frame:UIScreen.main.bounds)
        w.rootViewController=Controller()
        window=w
        w.makeKeyAndVisible()
        return true
    }
}
UIApplicationMain(CommandLine.argc,CommandLine.unsafeArgv,nil,NSStringFromClass(AppDelegate.self))
