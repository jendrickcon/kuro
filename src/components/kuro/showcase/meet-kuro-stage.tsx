import { memo, useId, useRef } from "react";
import type { Episode, Host } from "@contracts/episode.schema";
import { KuromateCharacterSvg } from "@/components/kuro/player/kuromate-character-svg";
import { ArtStyleDefs } from "@/components/kuro/studio/art-style-defs";
import { PixelArtCanvas } from "@/components/kuro/studio/pixel-art-canvas";
import { StudioPanoramicRoom } from "@/components/kuro/studio/studio-panoramic-room";
import { StudioDeskOverlay } from "@/components/kuro/studio/studio-desk-overlay";
import { getVisualRoomCrop } from "@/lib/experience/studio-room";
import { resolveMeetKuroFrame, type ShowcaseBeatDefinition, type MeetKuroTimingManifest } from "@/lib/experience/meet-kuro-showcase";
import { SHOWCASE_SCENE_REGISTRY } from "./meet-kuro-scenes";
import { ShowcaseKuroMascot } from "./showcase-kuro-mascot";

const Room = memo(StudioPanoramicRoom);
const Desk = memo(StudioDeskOverlay);
const Defs = memo(ArtStyleDefs);
const Performer = memo(function Performer({host, seat, beat, active, energy, tick, uid, calm}: {
  host: Host; seat: number; beat: ShowcaseBeatDefinition; active: boolean; energy: number;
  tick: number; uid: string; calm: boolean;
}) {
  const side = seat===0?"left":seat===beat.seats.length-1?"right":"center";
  const pulse = calm ? 0 : Math.sin(tick*.88);
  return <KuromateCharacterSvg host={host} hostIndex={["Maya","Leo","Sam"].indexOf(host.name)}
    castStyle={beat.cast} artStyle={beat.art} defsUid={uid} seatSide={side}
    elapsedSec={tick/12} isSpeaking={active} reducedMotion={calm} disableTurbulence
    lookDirection={active?"center":side==="left"?"right":"left"}
    speech={{viseme:energy>.48?"open-ah":energy>.17?"wide-ee":"rest", energy,
      headBobY:pulse*energy*3, headTiltDeg:pulse*2, gestureAmount:energy, earBounceDeg:pulse*8,
      eyebrowState:"neutral", mouthOpen:energy>.14}} />;
});

export interface ShowcaseStageProps {
  currentTimeMs: number;
  timing?: MeetKuroTimingManifest;
  audioEnergy?: number;
  isPlaying: boolean;
  reducedMotion: boolean;
}

export function MeetKuroShowcaseStage({episode,currentTimeMs,timing,audioEnergy,isPlaying,reducedMotion}:ShowcaseStageProps & { episode: Episode }) {
  const frame = resolveMeetKuroFrame(currentTimeMs,timing);
  const {beat,sceneProgress,sceneElapsed,index,name}=frame;
  const uid=useId().replace(/[^a-z0-9]/gi,"");
  const pixels=useRef<SVGSVGElement>(null);
  const Scene=SHOWCASE_SCENE_REGISTRY[beat.scene];
  const p=reducedMotion ? .84 : sceneProgress;
  const t=Math.min(1,sceneElapsed/520);
  const q=reducedMotion?0:(1-t)**2;
  const tr=beat.transition;
  const showRoom=["studio","portal","school","finale"].includes(beat.scene);
  const tick=Math.floor(currentTimeMs*.012);
  const isPixel=beat.art==="pixel-art";
  const camera = beat.scene==="studio" && index===1 && !reducedMotion ? Math.sin(frame.turnProgress*Math.PI)**2 : 0;
  const zoom = tr==="portal" && !reducedMotion ? Math.max(0,(p-.7)/.3)**3 : 0;
  const opacity=reducedMotion && index!==0 ? .84+.16*t : 1;
  return <div data-showcase-scene={beat.scene} data-transition={tr} data-turn={index+1}
    data-art-style={beat.art} data-cast-style={beat.cast} data-motion={reducedMotion?"calm":"full"}
    className="absolute inset-0 isolate m-auto aspect-[9/16] overflow-hidden bg-[#15152E]" style={{opacity,width:"min(100cqw, 56.25cqh)", height:"auto", bottom:"auto", top:"50%", translate:"0 -50%"}}>
    <div className="absolute inset-0 overflow-hidden" style={{
      transformOrigin:"left center",transform:tr==="fold"?`perspective(700px) rotateY(${q*-82}deg)`:
        tr==="channel"?`scaleY(${1-q*.98})`:tr==="page"?`translateX(${q*100}%) skewY(${-q*16}deg)`:undefined,
      clipPath:tr==="window"?`inset(0 0 0 ${q*100}%)`:tr==="bell"?`inset(0 ${q*100}% 0 0)`:
        tr==="halo"?`circle(${(1-q)*117}% at 50% 40%)`:undefined}}>
      {showRoom && <Room backdrop={beat.backdrop} artStyle={beat.art} castStyle={beat.cast} crop={getVisualRoomCrop()}
        cameraMode="wide" defsUid={uid} reducedMotion disableTurbulence className="absolute inset-0 h-full w-full" />}
      <svg ref={pixels} viewBox="0 0 360 640" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
        <Defs uid={uid} artStyle={beat.art} isNoir={beat.cast==="noir"} reducedMotion={reducedMotion} disableTurbulence />
        <Scene p={p} turn={index} calm={reducedMotion}/>
      </svg>
      {isPixel && <div className="absolute inset-0"><PixelArtCanvas sourceRef={pixels} triggerKey={String(reducedMotion?0:tick)} /></div>}
      <div className="absolute inset-0" style={{transform:`translateX(${-camera*12}%) scale(${1+camera*.48})`,opacity:1-zoom}}>
        {beat.seats.map((seat,i)=>{
          const host=episode.hosts.find(h=>h.name===seat)!;
          const active=name===seat;
          const drift=reducedMotion?0:Math.sin(p*12+i*2);
          const floating=isPixel?drift*6:tr==="window"?drift*1.2:0;
          const reveal=beat.scene==="school" && seat==="Sam"?q*47:0;
          const x=(beat.seats.length===2?[26,74]:[17,50,83])[i];
          const energy=active && isPlaying ? audioEnergy ?? (.55+.42*Math.sin(tick*1.78)) : 0;
          return <div key={seat} data-kuromate={seat} className="absolute" style={{
            left:x+"%", top:(beat.seats.length===2?40:46)+floating+reveal+"%",width:beat.seats.length===2?"54%":"40%",
            transform:`translateX(-50%) rotate(${isPixel?drift*15:0}deg) scale(${active?1.04:1})`,
            }}>
            {beat.cast==="noir" && <span aria-hidden="true" className="absolute left-[59%] top-[65%] z-10 size-2 rounded-full"
              style={{background:host.accentColor,boxShadow:"0 0 9px 2px "+host.accentColor}}/>}
            <div style={{filter:beat.cast==="noir"?"grayscale(1)":undefined}}>
            <Performer host={host} seat={i} beat={beat} active={active} tick={reducedMotion?0:tick}
              energy={Math.round(energy*6)/6} uid={uid} calm={reducedMotion}/>
            </div>
          </div>;
        })}
      </div>
      {!isPixel && <div className="absolute inset-x-0 top-[69%] h-[13%] overflow-hidden">
        <Desk artStyle={beat.art} castStyle={beat.cast} mode="wide" defsUid={uid} reducedMotion disableTurbulence />
      </div>}
      <div className="absolute inset-x-0 top-[71%] flex justify-around">
        {beat.seats.map(seat=><span key={seat} className="rounded-full border bg-black/85 px-2 py-0.5 text-[11px] font-bold"
          style={{borderColor:seat===name?"#fff":"transparent",color:episode.hosts.find(h=>h.name===seat)?.accentColor}}>{seat}</span>)}
      </div>
      {tr==="ripple" && p>.22 && !reducedMotion && <div className="absolute left-1/2 top-[42%] aspect-square w-full rounded-full border-[8px] border-[#FFE7A7]"
        style={{transform:`translate(-50%,-50%) scale(${(p-.22)*4})`,opacity:Math.max(0,1-(p-.22)*2)}}/>}
      {tr==="lamp" && <div className="absolute inset-0 bg-black" style={{opacity:q}}/>}
      {tr==="halo" && q>0 && <div className="absolute left-1/2 top-[40%] aspect-square w-full rounded-full border-[14px] border-amber-200"
        style={{transform:`translate(-50%,-50%) scale(${3*(1-q)})`}}/>}
      <ShowcaseKuroMascot frame={frame} reducedMotion={reducedMotion} isPlaying={isPlaying}/>
    </div>
  </div>;
}
