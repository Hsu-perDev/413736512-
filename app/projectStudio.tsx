"use client";
import React,{useEffect,useRef,useState} from "react";
import { Download, ImagePlus, Images, FileArchive, LoaderCircle, CheckCircle2, Maximize2, Minimize2, FileText, Sparkles } from "lucide-react";
import { type Design, stripDesigns } from "@/lib/design";
import { drawDesign } from "@/lib/artwork";
import { projectDesigns,currentImages,imagePath,projectRecord,zipFiles,safeName,currentNotes } from "@/lib/projectAssets";
import { type Job,type Prefs } from "@/lib/team";
import { Face } from "./ui";

function saveBlob(blob:Blob,name:string){
 const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function canvasBlob(c:HTMLCanvasElement){return new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("圖檔轉換失敗")),"image/png"));}
export function DesignCanvas({design,thumbnail=false}:{design:Design;thumbnail?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null),[ready,setReady]=useState(false),[large,setLarge]=useState(false);
 const generated=JSON.stringify(design);
 useEffect(()=>{let mounted=true;setReady(false);if(ref.current)void drawDesign(ref.current,JSON.parse(generated)).then(()=>{if(mounted)setReady(true)});return()=>{mounted=false};},[generated]);
 return <div className={"design-card "+(thumbnail?"thumbnail ":"")+(large?"expanded":"")}>
  <canvas ref={ref} aria-label={design.name+"，AI 設計圖"} />
  {!thumbnail&&<div className="design-meta"><div><b>{design.name}</b><small>{design.format==="poster"?"直式主視覺":design.format==="square"?"社群方形圖":"橫式視覺"} · PNG</small></div>
  <button className="icon mini" title={large?"縮小預覽":"放大預覽"} aria-label={large?"縮小預覽":"放大預覽"} onClick={()=>setLarge(!large)}>{large?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
  <button className="secondary art-download" disabled={!ready} onClick={async()=>{if(ref.current)saveBlob(await canvasBlob(ref.current),safeName(design.name)+".png")}}><Download size={15}/> PNG</button></div>}
  {!thumbnail&&design.description&&<p>{design.description}</p>}
 </div>
}
export function ProjectThumb({job}:{job:Job}){
 const raster=currentImages(job)[0],design=projectDesigns(job)[0]?.design;
 return raster?<img className="project-thumb-img" src={imagePath(job,raster)} alt={raster.name} loading="lazy"/>:design?<DesignCanvas design={design} thumbnail/>:null;
}
function richInline(s:string){return s.split(/(\*\*[^*]+\*\*)/).map((x,i)=>x.startsWith("**")&&x.endsWith("**")?<strong key={i}>{x.slice(2,-2)}</strong>:x);}
export function Readable({text}:{text:string}){
 const parts=stripDesigns(text).split(/(\x60\x60\x60[^\n]*\n[\s\S]*?\x60\x60\x60)/g);
 return <div className="readable">{parts.map((part,i)=>{
  if(part.startsWith("\x60\x60\x60"))return <pre key={i}><code>{part.replace(/^\x60\x60\x60[^\n]*\n|\x60\x60\x60$/g,"")}</code></pre>;
  return <React.Fragment key={i}>{part.split(/\r?\n/).map((line,k)=>{
    if(!line.trim())return <div className="md-gap" key={k}/>;
    if(/^#{1,4}\s/.test(line))return <h3 key={k}>{richInline(line.replace(/^#{1,4}\s+/,""))}</h3>;
    if(/^[-*•]\s/.test(line))return <p className="md-bullet" key={k}>{richInline(line.replace(/^[-*•]\s+/,""))}</p>;
    return <p key={k}>{richInline(line)}</p>;
  })}</React.Fragment>
 })}</div>
}
export function ProjectOutputs({job,prefs,onRefresh,toast}:{job:Job;prefs:Prefs;onRefresh:()=>Promise<void>;toast:(s:string)=>void}){
 const designs=projectDesigns(job),images=currentImages(job);
 const [busy,setBusy]=useState(""),[err,setError]=useState(""),[expanded,setExpanded]=useState<string|null>(null);
 const input=useRef<HTMLInputElement>(null),roundNotes=currentNotes(job).filter(n=>n.kind==="step"||n.kind==="result");
 const pending=job.status==="waiting"||job.status==="active",count=images.length+designs.length;
 async function upload(file:File){
  if(busy)return;
  setError("");setBusy("upload");
  try{
   // Accept actual local raster only. The server verifies MIME and bytes too.
   let source=file;
   if(!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error("請選擇 PNG、JPEG 或 WebP 圖片。");
   if(file.size>2250000){
    const bmp=await createImageBitmap(file);const c=document.createElement("canvas");const factor=Math.min(1,1600/Math.max(bmp.width,bmp.height));c.width=Math.round(bmp.width*factor);c.height=Math.round(bmp.height*factor);c.getContext("2d")!.drawImage(bmp,0,0,c.width,c.height);bmp.close();
    const compressed=await new Promise<Blob|null>(r=>c.toBlob(r,"image/jpeg",.85));if(!compressed||compressed.size>2250000)throw Error("圖片仍過大，請縮小後重試。");source=new File([compressed],safeName(file.name)+".jpg",{type:"image/jpeg"});
   }
   const f=new FormData();f.set("id",job.id);f.set("rev",String(job.rev));f.set("file",source);
   const r=await fetch("/api/artifact",{method:"POST",headers:{"x-loft-action":"1"},body:f});const d=await r.json() as {error?:string};if(!r.ok)throw Error(d.error||"上傳失敗");
   await onRefresh();toast("圖片已加入專案成果");
  }catch(e){setError(e instanceof Error?e.message:"上傳失敗");await onRefresh();}finally{setBusy("");if(input.current)input.current.value="";}
 }
 async function bundle(){
  if(busy)return;setBusy("zip");setError("");
  try{
   const files:{name:string;data:Uint8Array}[]=[{name:"完整專案.md",data:new TextEncoder().encode(projectRecord(job,prefs.people))}];
   for(let i=0;i<designs.length;i++){
    const d=designs[i].design,c=document.createElement("canvas");await drawDesign(c,d);files.push({name:"視覺/"+(i+1)+"-"+safeName(d.name)+".png",data:new Uint8Array(await (await canvasBlob(c)).arrayBuffer())});
   }
   for(let i=0;i<images.length;i++){
    const image=images[i],r=await fetch(imagePath(job,image),{cache:"no-store"});if(!r.ok)throw Error("有圖檔無法下載，請重新整理後再試。");
    files.push({name:"圖檔/"+(i+1)+"-"+safeName(image.name)+"."+({ "image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[image.mime]||"png"),data:new Uint8Array(await r.arrayBuffer())});
   }
   saveBlob(new Blob([zipFiles(files) as BlobPart],{type:"application/zip"}),safeName(job.title)+"-完整成果.zip");toast("已匯出完整專案");
  }catch(e){setError(e instanceof Error?e.message:"匯出失敗");}finally{setBusy("")}
 }
 return <section className="project-outputs">
  <div className="studio-heading"><div><h3><Images size={19}/> 視覺與交付成果</h3><p>{count?count+" 張圖檔／設計可審閱與下載":pending?"成員交件後，成品會直接顯示於此。":"此專案沒有圖像交件。"}</p></div>
   <button className="primary export-pack" disabled={!!busy||(!roundNotes.length&&!count)} onClick={bundle}>{busy==="zip"?<LoaderCircle className="spin" size={16}/>:<FileArchive size={17}/>} 完整成果 ZIP</button>
  </div>
  {count>0?<div className="design-grid">
   {images.map(a=><div key={a.id} className={"design-card "+(expanded===a.id?"expanded":"")}><img loading="lazy" src={imagePath(job,a)} alt={a.name}/><div className="design-meta"><div><b>{a.name}</b><small>{a.by>=0?(prefs.people[a.by]?.name||"AI")+"・AI 圖檔":"主管附件"}</small></div><button className="icon mini" aria-label="切換圖片大小" onClick={()=>setExpanded(expanded===a.id?null:a.id)}>{expanded===a.id?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button><a className="secondary art-download" href={imagePath(job,a)} download={safeName(a.name)}><Download size={15}/> 下載</a></div></div>)}
   {designs.map(({design,by},i)=><DesignCanvas key={design.name+design.format+i} design={design}/>)}
  </div>:<div className="empty-art"><Images size={28}/><span>{job.visual&&pending?"等待視覺設計師正式交件":"尚無圖片或設計"}</span>{job.visual&&pending&&<small>視覺階段必須提交有效圖案才可接續。</small>}</div>}
  {job.status!=="done"&&<div className="art-upload"><input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);}}/><button className="textLink" disabled={!!busy} onClick={()=>input.current?.click()}>{busy==="upload"?<LoaderCircle size={16} className="spin"/>:<ImagePlus size={16}/>} 加入圖檔</button><small>可附加 AI 生圖或主管提供的素材。</small></div>}
  {err&&<p className="warn" role="alert">{err}</p>}
  {!!roundNotes.length&&<div className="stage-deliveries"><h3><CheckCircle2 size={18}/> 已交付的成員成果</h3>{roundNotes.map((n,i)=><details key={n.at+":"+i}><summary><Face i={n.by<0?5:n.by} size={28}/><span>{prefs.people[n.by]?.name||prefs.me}・{n.kind==="result"?"品質驗收及最終整合":prefs.people[n.by]?.role}</span><span className="delivered">已交件</span></summary><Readable text={n.text}/></details>)}</div>}
 </section>
}
export const exhibitionBrief="規劃一場教育科技學系畢業展覽，從企劃發想、觀眾與策展定位、展場動線與互動設計，到視覺主題、主視覺海報與社群素材、宣傳文案、執行時程、預算假設、風險及完整驗收清單。主視覺需具備抽象藝術與商業設計質感。請團隊提出可直接使用的實際成品，未確認場地、日期、經費請列為待確認。";
export function ExhibitionExample({onSelect}:{onSelect:()=>void}){
 return <button type="button" className="exhibition-example" onClick={onSelect}><img src="/images/exhibition-example.webp" alt="虛構教育科技畢業展的 AI 生圖示範主視覺"/><span><strong><Sparkles size={17}/> 畢業展覽範例</strong><small>帶入策展、展場、視覺及宣傳需求，建立自己的專案。左圖為示範主視覺，不是本次專案成果。</small><em>帶入範例</em></span></button>
}
