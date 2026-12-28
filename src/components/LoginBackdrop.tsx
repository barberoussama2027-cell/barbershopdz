import { Suspense, lazy, useEffect, useState } from 'react';

const LightRays = lazy(() => import('./LightRays'));
const Orb = lazy(() => import('./Orb'));

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return matches;
}

export function LoginBackdrop() {
  const mobile = useMediaQuery('(max-width: 767px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  if (reducedMotion) return null;

  return (
    <div className="login-art" aria-hidden="true">
      <Suspense fallback={null}>
        {mobile ? (
          <Orb
            colors={['#f0d49a', '#dab875', '#8a5a2b']}
            hue={0}
            backgroundColor="#110d0b"
            size={1.5}
            glow={0.72}
            bleed={0.7}
            wobble={0.42}
            highlight={0.7}
            trail={0.42}
            tiltX={0.12}
            tiltY={0.08}
            speed={0.35}
            hoverIntensity={0.2}
            rotateOnHover={false}
            forceHoverState={false}
            followCursor={false}
            clickPulse={false}
            intro
            opacity={0.86}
            dpr={1}
          />
        ) : (
          <LightRays
            raysOrigin="top-center"
            raysColor="#efcd8e"
            raysSpeed={0.55}
            lightSpread={0.56}
            rayLength={3}
            rayDensity={1.35}
            tilt={0}
            raySharpness={0.56}
            glow={0.58}
            haze={0.04}
            atmosphere={0}
            intensity={0.88}
            pulsating={false}
            fadeDistance={1}
            saturation={0.95}
            followMouse
            mouseInfluence={0.06}
            cursorShadow={false}
            clickPulse={false}
            noiseAmount={0.03}
            distortion={0.08}
            intro
            lightMode={false}
            opacity={0.9}
            maxDevicePixelRatio={1.5}
          />
        )}
      </Suspense>
    </div>
  );
}
