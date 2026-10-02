import { useEffect, useRef } from "react";
import bgImg from "../../assets/parallax/bg.png";
import farBuildingsImg from "../../assets/parallax/far-buildings.png";
import buildingsImg from "../../assets/parallax/buildings.png";
import foregroundImg from "../../assets/parallax/skill-foreground.png";

// Full-screen pixel-art city backdrop shared by every full-bleed page: four
// stacked layers (sky → far buildings → buildings → foreground) that drift
// with the cursor, deeper layers moving less. Plain DOM + transforms — no
// WebGL — so it costs next to nothing next to the game scene.
//
// The source scene is 272x160px; every layer is drawn at the same "cover"
// scale of that box (max(100vw, 170vh)) so their pixel sizes stay consistent,
// anchored to the bottom of the screen and tiled horizontally.
const LAYERS = [
  { image: bgImg, depth: 0.05 },
  { image: farBuildingsImg, depth: 0.14 },
  { image: buildingsImg, depth: 0.28 },
  { image: foregroundImg, depth: 0.5 },
];

const LAYER_SIZE = "max(100vw, 170vh) auto";

export default function ParallaxBackground({ opacity = 1, tint, parallaxStrength = 0.5 }) {
  const layerRefs = useRef([]);
  const pointer = useRef({ tx: 0, ty: 0, x: 0, y: 0 });

  useEffect(() => {
    const p = pointer.current;
    const onMove = (e) => {
      p.tx = (e.clientX / window.innerWidth) * 2 - 1;
      p.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    let frame;
    const tick = () => {
      p.x += (p.tx - p.x) * 0.045;
      p.y += (p.ty - p.y) * 0.045;
      layerRefs.current.forEach((el, i) => {
        if (!el) return;
        const { depth } = LAYERS[i];
        const shift = depth * 42 * parallaxStrength;
        el.style.transform = `translate3d(${(-p.x * shift).toFixed(2)}px, ${(
          -p.y * shift * 0.35
        ).toFixed(2)}px, 0) scale(${1.04 + depth * 0.1})`;
      });
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [parallaxStrength]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ opacity }}
    >
      {LAYERS.map((layer, i) => (
        <div
          key={i}
          ref={(el) => {
            layerRefs.current[i] = el;
          }}
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${layer.image})`,
            backgroundSize: LAYER_SIZE,
            backgroundPosition: "center bottom",
            backgroundRepeat: "repeat-x",
            imageRendering: "pixelated",
            // The scale head-room keeps edges hidden while the layer drifts.
            transform: `scale(${1.04 + layer.depth * 0.1})`,
          }}
        />
      ))}
      {tint && (
        <div
          className="absolute inset-0"
          style={{ backgroundColor: tint, opacity: 0.25, mixBlendMode: "overlay" }}
        />
      )}
    </div>
  );
}
