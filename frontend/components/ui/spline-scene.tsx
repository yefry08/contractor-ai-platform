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
  const [mounted, setMounted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || loaded) return;
    setTimedOut(false);
    const timeout = window.setTimeout(() => setTimedOut(true), 12000);
    return () => window.clearTimeout(timeout);
  }, [mounted, loaded, retry]);

  function retryScene() {
    setLoaded(false);
    setTimedOut(false);
    setRetry((value) => value + 1);
  }

  return (
    <SplineErrorBoundary>
      {mounted ? (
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
        <div className="spline-fallback" aria-hidden="true">
          <span className="spline-fallback-spinner" />
        </div>
      )}
    </SplineErrorBoundary>
  );
}
