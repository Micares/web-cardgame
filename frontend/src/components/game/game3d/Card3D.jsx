import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CARD_W, CARD_H } from "../../blueprint/layout";
import {getCardFrontTexture,getCardFrontTextureGlow,getCardBackTexture,loadIllustration,} from "../../blueprint/cardTextures";

const POS_LAMBDA = 11;
const ROT_LAMBDA = 13;
const NO_RAYCAST = () => null;

// A single card rendered as two textured planes (front + back). The
// position/rotation/scale props are TARGETS: the group eases toward them every
// frame, so fan reflows, hover lifts and selections animate for free.
// Face-down cards show the back art on both sides, so no information leaks
// whatever the viewing angle.
export default function Card3D({
  card,
  images,
  faceDown = false,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  glowColor = null,
  dimmed = false,
  instant = false,
  hitAreaFraction = 1,
  onClick,
  onPointerDown,
  onPointerOver,
  onPointerOut,
}) {
  const group = useRef(null);

  const frontFor = (imgs) =>
    glowColor ? getCardFrontTextureGlow(card, imgs, glowColor) : getCardFrontTexture(card, imgs);

  const [frontTexture, setFrontTexture] = useState(() =>
    faceDown || !card ? getCardBackTexture(images) : frontFor(images)
  );
  useEffect(() => {
    let cancelled = false;
    if (faceDown || !card) {
      setFrontTexture(getCardBackTexture(images));
      return undefined;
    }
    setFrontTexture(frontFor(images));
    if (!card.illustration_url) return undefined;
    loadIllustration(card.illustration_url)
      .then((illustration) => {
        if (cancelled) return;
        setFrontTexture(frontFor({ ...images, illustration }));
      })
      .catch(() => {
        // Ignore illustration load errors; the card will just keep rendering with the placeholder.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- frontFor is derived from these
  }, [card, faceDown, images, glowColor]);

  const backTexture = useMemo(() => getCardBackTexture(images), [images]);

  // Spawn slightly above and smaller than the target so newly drawn/played
  // cards pop into place instead of appearing frozen.
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    g.position.set(position[0], position[1] + scale * 0.4, position[2]);
    g.rotation.set(...rotation);
    g.scale.setScalar(scale * 0.85);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial pose only
  }, []);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    if (instant) {
      g.position.set(...position);
      g.rotation.set(...rotation);
      g.scale.setScalar(scale);
      return;
    }
    g.position.x = THREE.MathUtils.damp(g.position.x, position[0], POS_LAMBDA, delta);
    g.position.y = THREE.MathUtils.damp(g.position.y, position[1], POS_LAMBDA, delta);
    g.position.z = THREE.MathUtils.damp(g.position.z, position[2], POS_LAMBDA, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rotation[0], ROT_LAMBDA, delta);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, rotation[1], ROT_LAMBDA, delta);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, rotation[2], ROT_LAMBDA, delta);
    const s = THREE.MathUtils.damp(g.scale.x, scale, POS_LAMBDA, delta);
    g.scale.setScalar(s);
  });

  const tint = dimmed ? "#5f5f5f" : "#ffffff";

  const hitHeight = CARD_H * hitAreaFraction;
  const hitOffsetY = -(CARD_H - hitHeight) / 2;

  return (
    <group
      ref={group}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <mesh raycast={NO_RAYCAST}>
        <planeGeometry args={[CARD_W, CARD_H]} />
        <meshBasicMaterial map={frontTexture} color={tint} transparent alphaTest={0.08} />
      </mesh>
      <mesh rotation={[0, Math.PI, 0]} position={[0, 0, -0.004]} raycast={NO_RAYCAST}>
        <planeGeometry args={[CARD_W, CARD_H]} />
        <meshBasicMaterial map={backTexture} color={tint} transparent alphaTest={0.08} />
      </mesh>
      <mesh position={[0, hitOffsetY, 0.002]}>
        <planeGeometry args={[CARD_W, hitHeight]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}
