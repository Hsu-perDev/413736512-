import { owner, Problem, attachRaster, loadRaster } from "@/lib/dbOffice";
export const dynamic="force-dynamic";
function fail(e:unknown){return Response.json({error:e instanceof Problem?e.message:"圖片操作失敗，請稍後再試。"}, {status:e instanceof Problem?e.http:500,headers:{"Cache-Control":"private, no-store"}});}
export async function GET(req:Request){
 try {
  const q=new URL(req.url).searchParams;
  const {asset,object}=await loadRaster(owner(req),q.get("job")||"",q.get("asset")||"");
  return new Response(object.body,{headers:{"Content-Type":asset.mime,"Content-Length":String(asset.size),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'"}});
 }catch(e){return fail(e);}
}
export async function POST(req:Request){
 try {
  if(req.headers.get("x-loft-action")!=="1"||req.headers.get("sec-fetch-site")==="cross-site")throw new Problem("請從自己的辦公室上傳。",403);
  const user=owner(req);
  if(Number(req.headers.get("content-length")||0)>2400000)throw new Problem("圖片需小於 2.25 MB。",413);
  const form=await req.formData(),file=form.get("file");
  if(!(file instanceof File)||file.size>2250000)throw new Problem("請選擇小於 2.25 MB 的 PNG、JPEG 或 WebP。",400);
  const r=await attachRaster(user,String(form.get("id")),Number(form.get("rev")),file.name.slice(0,100),file.type,new Uint8Array(await file.arrayBuffer()));
  return Response.json(r,{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return fail(e);}
}
