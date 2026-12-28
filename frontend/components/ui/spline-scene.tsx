"use client";

import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";

const Spline = lazy(() => import("@splinetool/react-spline"));

function canUseWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return (
      canvas.getContext("webgl2") !== null ||
      canvas.getContext("webgl") !== null ||
      canvas.getContext("experimental-webgl") !== null
    );
  } catch {
    return false;
  }
}

type SplineSceneProps = {
  scene: string;
  className?: string;
};

class SplineErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unable to render the Spline scene.", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <div className="spline-fallback" aria-hidden="true" />;
    }

    return this.props.children;
  }
}

export function SplineScene({ scene, className = "" }: SplineSceneProps) {
  const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setWebglAvailable(canUseWebGL());
  }, []);

  useEffect(() => {
    if (webglAvailable !== true || loaded) return;
    setTimedOut(false);
    const timeout = window.setTimeout(() => setTimedOut(true), 15000);
    return () => window.clearTimeout(timeout);
  }, [webglAvailable, loaded, retry]);

  function retryScene() {
    setLoaded(false);
    setTimedOut(false);
    setRetry((value) => value + 1);
    setWebglAvailable(canUseWebGL());
  }

  return (
    <SplineErrorBoundary>
      {webglAvailable === true ? (
        <Suspense
          fallback={
            <div className="spline-fallback">
              <span className="spline-fallback-spinner" />
            </div>
          }
        >
          <div className={className}>
            <Spline
              key={retry}
              scene={scene}
              onLoad={() => setLoaded(true)}
            />
            {!loaded && (
              timedOut ? (
                <button type="button" className="spline-retry" onClick={retryScene}>
                  Try 3D again
                </button>
              ) : (
                <div className="spline-fallback spline-loading-overlay" aria-hidden="true">
                  <span className="spline-fallback-spinner" />
                </div>
              )
            )}
          </div>
        </Suspense>
      ) : (
        <div className="spline-fallback">
          {webglAvailable === null && <span className="spline-fallback-spinner" />}
          {webglAvailable === false && (
            <button type="button" className="spline-retry" onClick={retryScene}>
              Retry 3D
            </button>
          )}
        </div>
      )}
    </SplineErrorBoundary>
  );
}
