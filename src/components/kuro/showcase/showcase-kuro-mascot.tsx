import { memo } from "react";
import { KuroMascotSvg } from "@/components/kuro/mascot/kuro-mascot-svg";
import type { ShowcaseFrame } from "@/lib/experience/meet-kuro-showcase";

const Mascot = memo(KuroMascotSvg);
export function ShowcaseKuroMascot({frame,reducedMotion,isPlaying}: {
  frame: ShowcaseFrame; reducedMotion: boolean; isPlaying: boolean;
}) {
  const cue = frame.beat.guide;
  if (!cue) return null;
  const p = reducedMotion ? 1 : frame.sceneProgress;
  const clay = frame.beat.scene === "forest" && !reducedMotion;
  const t = clay ? Math.min(1,p/0.22) : Math.min(1,p*1.25);
  const [x,y,size,angle] = cue.from.map((v,i)=>v+(cue.to[i]-v)*t*t*(3-2*t));
  const squash = clay ? Math.exp(-Math.pow((p-0.22)*27,2))*0.34 : 0;
  const bob = reducedMotion ? 0 : Math.sin(frame.time/285)*1.8;
  const stars = cue.eyeExpressionOverride === "starry";
  return <div className="pointer-events-none absolute z-20 aspect-square" aria-hidden="true"
    style={{left:x+"%",top:(y+bob)+"%",width:size+"%",transform:`translate(-50%,-50%) rotate(${reducedMotion?0:angle}deg) scale(${1+squash},${1-squash})`}}>
    {stars && [0,1,2,3,4,5].map(n=><span key={n} className="absolute left-1/2 top-1/2 text-[#FFE195]"
      style={{transform:`rotate(${60*n}deg) translateY(-${reducedMotion?3:3+Math.sin(p*14+n)*0.55}em)`}}>✦</span>)}
    <Mascot state={cue.state} finishMode={cue.finishMode} eyeExpressionOverride={p>0.42 && cue.settle || cue.eyeExpressionOverride}
      enableParallax={false} interactive={false} reducedMotion={reducedMotion || !isPlaying} />
  </div>;
}
