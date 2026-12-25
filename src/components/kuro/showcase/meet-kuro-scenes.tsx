import type { ComponentType, ReactNode } from "react";
import type { ShowcaseSceneId } from "@/lib/experience/meet-kuro-showcase";

export interface SceneProps { p: number; turn: number; calm: boolean; }
const seq = (n: number) => Array.from({length:n},(_,i)=>i);
const wave = (p:number) => Math.sin(p*2*Math.PI);
const clamp = (x:number) => Math.min(1,Math.max(0,x));
function Plaque({children,y=121,fill="#191731",color="#FFF2CD"}:{children:ReactNode;y?:number;fill?:string;color?:string}) {
  return <g transform={`translate(180 ${y})`}>
    <rect x="-133" y="-20" width="266" height="40" rx="18" fill={fill} opacity=".91" stroke={color} strokeOpacity=".35"/>
    <text textAnchor="middle" y="6" fill={color} fontSize="15" fontWeight="800" letterSpacing=".5">{children}</text>
  </g>;
}

export function GlitchTvPortalOverlay({p,turn,calm}:SceneProps) {
  const portal=turn>=4;
  if(turn<3) return null;
  const z=portal && !calm ? 1+6*clamp((p-.69)/.31)**3 : 1;
  const shift=portal && p<.36 && !calm ? 7*wave(p*10):0;
  return <g transform={`translate(180 188) scale(${z}) translate(-180 -188)`}>
    {[-1,1].map(i=><rect key={i} x={39+shift*i} y="94" width="282" height="181" rx="20" fill={i>0?"#19dfff":"#ff496d"} opacity={shift?.7:.09}/>)}
    <rect x="40" y="93" width="280" height="181" rx="20" fill="#0d1831" fillOpacity=".91" stroke="#97CDF5" strokeWidth="2"/>
    <text x="180" y="123" textAnchor="middle" fontSize="12" fontWeight="bold" letterSpacing="2" fill="#D8F5FF">{portal?"SIGNAL FOUND":"MY STUDY ROUTINE"}</text>
    {!portal && ["LISTEN","SKETCH","RECALL"].map((word,i)=>{
      const h=(28+i*23)*(calm?1:clamp((p-.785)*10-i*.24));
      return <g key={word}><rect x={76+i*78} y={227-h} width="50" height={h} rx="5" fill={["#71ddff","#FF8864","#FFDB84"][i]}/>
        <text x={101+i*78} y="247" fill="#FFEEDB" fontSize="10" fontWeight="bold" textAnchor="middle">{word}</text></g>;
    })}
    {portal && seq(19).map(i=><path key={i} d={`M${50+shift*wave(i*.123)} ${135+i*7}h260`} stroke={i%2?"#FF817D":"#5CE1E6"} strokeWidth={i%5?1:4} opacity={calm?.04:.17}/>)}
  </g>;
}
export function TrainCommuteScene({p}:SceneProps) {
  return <>
    <rect width="360" height="640" fill="#28233f"/><rect y="80" width="360" height="325" fill="#EE9172"/>
    <circle cx="258" cy="170" r="50" fill="#FFE4A5"/>
    {[0,1].map(k=><g key={k} transform={`translate(${-((p*(k+1)*210)%240)} 0)`}>
      {seq(18).map(i=><g key={i} transform={`translate(${i*40} ${191+52*k+30*wave(i/6)})`}>
        <path d="M0 0h34v144H0z" fill={k?"#39365d":"#AC6472"}/>
        {seq(5).map(j=><path key={j} d={`M6 ${10+j*16}h8m6 0h7`} stroke="#FFDD9E" strokeWidth="5"/>)}
      </g>)}</g>)}
    <path d={`M${380-(p*1450)%425} 78v298`} stroke="#343052" strokeWidth="12"/>
    <path d="M0 87h360M0 365h360M33 87v278M326 87v278" stroke="#171930" strokeWidth="19"/>
    {seq(4).map(i=><g key={i} transform={`translate(${20+((p*340+i*57)%226)} ${199+24*wave(p*2+i/4)}) rotate(${-16+i*7})`}>
      <path d="M-20 -29h31l10 10v47h-41z" fill="#FFF3CE"/><path d="M11 -29v10h10" fill="#FF9678"/>
      <text x="-15" y="-3" fill="#A83A2F" fontSize="14" fontWeight="900">PDF</text><path d="M-14 6h29m-29 8h18" stroke="#937968" strokeWidth="3"/>
    </g>)}
    {seq(32).map(i=><path key={i} d={`M${90+i*6} 264v${26*wave(p*5+i/9)}`} stroke={i%2?"#32EBEC":"#FF885C"} strokeWidth="4" strokeLinecap="round"/>)}
    <path d="M266 270v-14a24 24 0 0 1 48 0v14m-44-10v15m40-15v15" stroke="#fff2bf" strokeWidth="8" fill="none"/>
    <Plaque>01 / ON THE TRAIN</Plaque>
  </>;
}
export function NeighborhoodWalkScene({p}:SceneProps) {
  return <>
    <rect width="360" height="640" fill="#FDA775"/><circle cx="88" cy="169" r="63" fill="#FFE3A5"/>
    <pattern id="walk-dots" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#992B53" opacity=".35"/></pattern>
    <rect width="360" height="440" fill="url(#walk-dots)"/>
    {seq(7).map(i=><g key={i} transform={`translate(${i*101-85-100*p} ${237+wave(i*.34)*22})`}>
      <path d="M0 0l48-40 48 40v160H0z" fill={i%2?"#955070":"#694173"}/>
      <path d="M18 17h17v27H18zM60 17h17v27H60z" fill="#FFD4A3"/>
      <path d="M50 80v59" stroke="#193052" strokeWidth="10"/>
      <ellipse cx={50+4*wave(p+i)} cy="73" rx="36" ry="50" fill="#16565A"/>
    </g>)}
    <path d="M0 366h360v225H0z" fill="#C76664"/>
    {seq(3).map(i=><g key={i} transform={`translate(${i*221-210*p} 0)`}><path d="M0 409V194q0-20 24-20" fill="none" stroke="#2C2846" strokeWidth="8"/><circle cx="24" cy="180" r="13" fill="#FFF5BB"/><circle cx="24" cy="180" r="23" fill="#FFF5BB" opacity=".33"/></g>)}
    {["Topic","Notes","PDF / DOCX"].map((s,i)=><g key={s} transform={`translate(${26+i*94} ${146+i*27+5*wave(p*2+i/3)})`}><rect width={i===2?117:78} height="32" rx="15" fill="#fff6d9"/><text x="14" y="21" fontSize="14" fontWeight="bold" fill="#421F42">{s}</text></g>)}
  </>;
}
export function SchoolCampusScene({p}:SceneProps) {
  return <>
    <rect x="30" y="100" width="300" height="171" rx="9" stroke="#C17D50" strokeWidth="9" fill="#163F39"/>
    <g transform={`translate(180 120) rotate(${wave(p*5)*18*(1-p)})`}><path d="M-20 6q8-6 8-19a12 12 0 0 1 24 0q0 13 8 19z" fill="#FFD56A"/><circle cy="9" r="4" fill="#FFE8B1"/></g>
    <text x="180" y="196" fill="#F7F1C8" textAnchor="middle" fontSize="19" opacity={clamp(1-p*2.7)}>v = d / t     d = v × t</text>
    <g opacity={clamp((p-.25)*5)}>{["Read","Recall","Check"].map((t,i)=><g key={t}><rect x={54+i*89} y="164" rx="7" width="72" height="48" fill={["#A0DDD1","#FBD38C","#F69874"][i]}/><text x={90+i*89} y="194" textAnchor="middle" fontWeight="bold" fontSize="14" fill="#152E32">{t}</text></g>)}</g>
  </>;
}
export function ZeroGravitySpaceScene({p}:SceneProps) {
  return <g shapeRendering="crispEdges">
    <rect width="360" height="640" fill="#151539"/>
    {seq(58).map(i=><path key={i} d={`M${(i*131)%360} ${(i*73)%550}h4v4h-4z`} fill={i%2?"#fff5aa":"#68ecff"} opacity={.62+.34*wave(p*2+i/7)}/>)}
    <g transform={`translate(${57+66*p} ${205+21*wave(p)}) rotate(-22)`}><circle r="38" fill="#F37982"/><path d="M-52-4h104v9H-52z" fill="#FFDB72"/></g>
    <g transform={`translate(${307-36*p} ${251-70*p}) rotate(${p*70})`}><path d="M-13-13h27v8h10v18H14v6h-27z" fill="#fff5cb"/><path d="M-10-8h20" stroke="#984721" strokeWidth="6"/><path d="M-7-37h5v9h-5zM4-24h8v7H4z" fill="#ca794e"/></g>
    <path d={`M${40+p*80} 290l29 5 -7 33 -29-5z`} fill="#54CBCF"/>
    <Plaque y={106}>CH 04 · 8-BIT</Plaque>
  </g>;
}
export function ClayForestDogScene({p}:SceneProps) {
  return <>
    <rect width="360" height="640" fill="#9CDED4"/><circle cx="262" cy="159" r="64" fill="#FFE791"/>
    <ellipse cx="173" cy="485" rx="380" ry="255" fill="#7CBB75"/>
    {seq(8).map(i=><g key={i} transform={`translate(${i*58-25} ${268+36*wave(i*.4)}) rotate(${wave(p+i*.4)*4})`}>
      <path d="M0 0v144" stroke="#774635" strokeWidth="17" strokeLinecap="round"/>
      {[2,1,0].map(j=><path key={j} d={`M-34 ${j*28}l34-59 34 59z`} stroke={j%2?"#348364":"#24745A"} fill={j%2?"#348364":"#24745A"} strokeWidth="22" strokeLinejoin="round"/>)}
      <path d="M-21-32l18-30" stroke="#9ED496" strokeWidth="8" strokeLinecap="round"/>
    </g>)}
    <Plaque fill="#134A41">6 Art Styles · 5 Casts</Plaque>
  </>;
}
export function SketchbookLiveDrawScene({p}:SceneProps) {
  return <>
    <rect width="360" height="640" fill="#FFF1CE"/>
    {seq(25).map(i=><path key={i} d={`M0 ${32*i}h360`} stroke="#90A5C0" opacity=".55"/>)}
    <path d="M29 0v640" stroke="#D58D84"/>
    <text x="180" y="125" fontSize="20" fill="#423941" textAnchor="middle" fontWeight="bold">What stuck?</text>
    <path d="M50 199q0-43 38-43t38 43q-3 42-37 41t-39-41m84 0h66l-15-14m15 14-16 16m32-48 84 3-3 79-81-2zM229 194l22 23 38-46"
      fill="none" stroke="#393745" strokeWidth="4" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1-clamp(p*1.32)}/>
  </>;
}
export function OldNoirTvScene({p}:SceneProps) {
  return <>
    <rect width="360" height="640" fill="#18191C"/>
    <path d="M0 0L283 0L360 523H178Z" fill="#CAC9C3" opacity=".38"/>
    <g transform={`translate(0 ${-70*(1-clamp(p*6))}) rotate(-13 180 140)`}>
      {seq(19).map(i=><rect key={i} x="-70" width="550" y={i*26} height="14" fill="#050608" opacity=".7"/>)}
    </g>
    <rect x="10" y="64" width="340" height="451" rx="54" stroke="#A9A69B" strokeWidth="5" fill="none"/>
    <Plaque fill="#090909" color="#FAF7EC">CASE 08 · OFF THE GRID</Plaque>
    <rect x="54" y="158" width="252" height="59" rx="10" fill="#080808" opacity=".84"/>
    <text x="180" y="181" fill="#FFF" textAnchor="middle" fontWeight="bold" fontSize="16">Save offline · 15 episodes</text>
    <text x="180" y="207" fill="#FFF" textAnchor="middle" fontSize="14">Airplane mode PWA · 9:16 MP4</text>
  </>;
}
export function KuroFinaleLockup({p}:SceneProps) {
  return <g opacity={clamp(p*6)}>
    <rect x="40" y="85" rx="20" width="280" height="99" fill="#141630" fillOpacity=".93"/>
    <text x="180" y="136" fill="#FFF6DB" fontSize="43" fontWeight="900" textAnchor="middle">Kuro</text>
    <text x="180" y="163" fill="#7FF4FF" fontWeight="bold" fontSize="17" textAnchor="middle">More voices. Clearer ideas.</text>
  </g>;
}
export const SHOWCASE_SCENE_REGISTRY: Record<ShowcaseSceneId,ComponentType<SceneProps>> = {
  studio: GlitchTvPortalOverlay, portal: GlitchTvPortalOverlay, train: TrainCommuteScene,
  walk: NeighborhoodWalkScene, school: SchoolCampusScene, space: ZeroGravitySpaceScene,
  forest: ClayForestDogScene, sketch: SketchbookLiveDrawScene, noir: OldNoirTvScene, finale: KuroFinaleLockup,
};
