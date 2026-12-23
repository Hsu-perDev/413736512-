import { dimensions, type Design } from "./design";

function luminance(hex:string) {
  const rgb=hex.match(/[0-9a-f]{2}/gi)!.map(x=>parseInt(x,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
}
const contrast=(a:string,b:string)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
const withAlpha=(h:string,a:number)=>h+Math.round(a*255).toString(16).padStart(2,"0");
function polygon(ctx:CanvasRenderingContext2D, pts:number[][], fill:string|CanvasGradient, stroke?:string){
  ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}
function wrap(ctx:CanvasRenderingContext2D,str:string,width:number){
  const all:string[]=[];
  for(const paragraph of str.split("\n")){
    let l="";for(const word of paragraph.match(/[a-zA-Z0-9]+(?:[-’'][a-zA-Z0-9]+)*\s*|\s+|./gu)||[]){
      if(l&&ctx.measureText(l+word).width>width){all.push(l.trim());l=word.trimStart();}else l+=word;
    }
    if(l.trim())all.push(l.trim());else if(!paragraph)all.push("");
  }
  return all;
}
function text(ctx:CanvasRenderingContext2D,content:string,x:number,y:number,w:number,h:number,maxSize:number,weight:number,ink:string,center=false){
  if(!content.trim())return;
  const fontFamily='"Manrope", "PingFang TC", "Noto Sans CJK TC", "Microsoft JhengHei", sans-serif';
  let size=maxSize,lines:string[]=[];
  for(;size>=12;size-=2){ctx.font=weight+" "+size+"px "+fontFamily;lines=wrap(ctx,content,w);if(lines.length*size*1.13<=h&&lines.every(l=>ctx.measureText(l).width<=w))break;}
  ctx.font=weight+" "+size+"px "+fontFamily;ctx.fillStyle=ink;ctx.textBaseline="top";ctx.textAlign=center?"center":"left";
  lines.slice(0,Math.max(1,Math.floor(h/(size*1.13)))).forEach((l,i)=>ctx.fillText(l,x,y+i*size*1.13,w));
}
export async function drawDesign(canvas:HTMLCanvasElement,d:Design){
  const [W,H]=dimensions[d.format];canvas.width=W;canvas.height=H;
  try{await document.fonts.ready;}catch{}
  const c=canvas.getContext("2d");if(!c)return;
  const {background:bg,accent:a,secondary:b}=d.palette;
  const ink=contrast(bg,d.palette.ink)>=4.1?d.palette.ink:contrast(bg,"#FFFFFF")>contrast(bg,"#121820")?"#FFFFFF":"#121820";
  const m=Math.round(Math.min(W,H)*.065),wide=d.format==="wide";
  let seed=d.seed||1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,bg);g.addColorStop(.6,bg);g.addColorStop(1,withAlpha(b,1));
  c.fillStyle=bg;c.fillRect(0,0,W,H);
  // Discreet grain, grid and editorial margin details.
  c.globalAlpha=.17;c.fillStyle=ink;for(let i=0;i<6000;i++){const x=rnd()*W,y=rnd()*H;c.fillRect(x,y,1+rnd()*1.8,1+rnd()*1.8);}c.globalAlpha=1;
  c.strokeStyle=withAlpha(ink,.12);c.lineWidth=1;
  for(let x=m;x<W-m;x+=Math.min(W,H)/12){c.beginPath();c.moveTo(x,m);c.lineTo(x,H-m);c.stroke();}
  for(let y=m;y<H-m;y+=Math.min(W,H)/12){c.beginPath();c.moveTo(m,y);c.lineTo(W-m,y);c.stroke();}
  const center=d.layout==="center",split=d.layout==="split"||wide;
  const cx=split?W*.755:W*.52,cy=split?H*.49:center?H*.55:H*.57;
  const r=Math.min(W,H)*(split?.265:.34);
  c.save();c.translate(cx,cy);c.rotate((rnd()-.5)*.42);
  const grad=(x1:number,y1:number,x2:number,y2:number)=>{const v=c.createLinearGradient(x1,y1,x2,y2);v.addColorStop(0,a);v.addColorStop(.55,b);v.addColorStop(1,withAlpha(a,.68));return v;};
  c.strokeStyle=withAlpha(ink,.65);c.lineWidth=1.4;
  if(d.motif==="prism"){
    for(let i=0;i<4;i++){
      const q=1-i*.14,dx=(i-1.5)*r*.12,dy=(i-1.5)*r*.15;
      const pts=[[dx-r*.88*q,dy-r*.26*q],[dx-r*.18*q,dy-r*.94*q],[dx+r*.78*q,dy-r*.48*q],[dx+r*.91*q,dy+r*.32*q],[dx+r*.08*q,dy+r*.92*q],[dx-r*.76*q,dy+r*.41*q]];
      polygon(c,[pts[0],pts[1],pts[2],[dx,dy]],i%2?b:grad(-r,-r,r,r),withAlpha(ink,.28));
      polygon(c,[pts[2],pts[3],pts[4],[dx,dy]],i%2?a:grad(0,-r,r,r),withAlpha(ink,.32));
      polygon(c,[pts[4],pts[5],pts[0],[dx,dy]],withAlpha(i%2?b:a,.68),withAlpha(ink,.35));
    }
  }else if(d.motif==="orbit"){
    for(let i=0;i<13;i++){c.save();c.rotate(i*Math.PI/13);c.beginPath();c.ellipse(0,0,r,r*.33,0,0,Math.PI*2);c.strokeStyle=grad(-r,-r,r,r);c.lineWidth=5+i*.65;c.stroke();c.restore();}
    c.beginPath();c.arc(0,0,r*.32,0,Math.PI*2);c.fillStyle=grad(-r,-r,r,r);c.fill();
  }else if(d.motif==="ribbon"||d.motif==="wave"){
    for(let i=0;i<12;i++){const q=(i-5.5)*r*.1;c.beginPath();c.moveTo(-r,q-r*.3);c.bezierCurveTo(-r*.6,-r*.96+q,r*.53,r*.85+q,r,q-r*.1);c.strokeStyle=i%3===0?b:grad(-r,-r,r,r);c.lineWidth=r*.07;c.lineCap="round";c.stroke();}
    for(const x of [-.72,.69]){c.beginPath();c.arc(x*r,x*r*.46,r*.12,0,Math.PI*2);c.fillStyle=a;c.fill();}
  }else if(d.motif==="grid"||d.motif==="collage"){
    for(let row=0;row<4;row++)for(let col=0;col<4;col++){const s=r*.45,x=(col-2)*s,y=(row-2)*s,k=rnd();c.fillStyle=k>.69?a:k>.33?b:withAlpha(ink,.25);if(k>.56){c.beginPath();c.arc(x+s/2,y+s/2,s*.43,0,Math.PI*2);c.fill();}else if(k>.21)polygon(c,[[x,y+s],[x+s,y],[x+s,y+s]],c.fillStyle as string);else c.fillRect(x+s*.05,y+s*.05,s*.88,s*.88);}
  }else if(d.motif==="bloom"){
    for(let i=0;i<14;i++){c.save();c.rotate(i*2*Math.PI/14);c.beginPath();c.ellipse(0,r*.43,r*.19,r*.53,0,0,Math.PI*2);c.fillStyle=withAlpha(i%2?a:b,.7);c.fill();c.restore();}
    c.fillStyle=ink;c.beginPath();c.arc(0,0,r*.12,0,Math.PI*2);c.fill();
  }else{
    c.beginPath();c.arc(0,0,r*.78,0,Math.PI*2);c.fillStyle=grad(-r,-r,r,r);c.fill();c.globalCompositeOperation="destination-over";c.globalCompositeOperation="source-over";
    c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(-r*.91,-r*.91,r*1.82,r*1.82);
  }
  c.restore();
  c.fillStyle=withAlpha(bg,.92); // keep typography legible on the actual colored background
  const topH=split?H*.84:center?H*.21:H*.28;
  c.fillRect(m*.55,m*.62,split?W*.51:W-m*1.1,topH);
  const tx=center?W/2:m,tw=split?W*.47:W-2*m;
  text(c,d.eyebrow,tx,m,tw,H*.055,Math.min(W,H)*.026,700,ink,center);
  text(c,d.headline,tx,m+H*.075,tw,split?H*.43:center?H*.15:H*.205,Math.min(W,H)*(split?.118:.103),850,ink,center);
  if(split)text(c,d.subheadline,tx,H*.62,tw,H*.17,Math.min(W,H)*.043,550,ink,center);
  else {
    c.fillStyle=withAlpha(bg,.96);c.fillRect(m*.55,H*.805,W-m*1.1,H*.13);
    text(c,d.subheadline,tx,H*.82,tw,H*.09,Math.min(W,H)*.041,650,ink,center);
  }
  c.strokeStyle=ink;c.lineWidth=1.8;c.beginPath();c.moveTo(m,H-m*.96);c.lineTo(W-m,H-m*.96);c.stroke();
  text(c,d.footer,m,H-m*.8,W-2*m,m*.7,Math.min(W,H)*.022,650,ink);
  // Small registration mark: an actual graphical motif, not decorative copy.
  c.fillStyle=a;c.fillRect(W-m*1.45,m*.8,m*.43,m*.43);c.fillStyle=b;c.fillRect(W-m*1.03,m*.8,m*.22,m*.43);
}
