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
    const context = canvas.getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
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

  useEffect(() => {
    setWebglAvailable(canUseWebGL());
  }, []);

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
          <Spline scene={scene} className={className} />
        </Suspense>
      ) : (
        <div className="spline-fallback">
          {webglAvailable === null && <span className="spline-fallback-spinner" />}
        </div>
      )}
    </SplineErrorBoundary>
  );
}
