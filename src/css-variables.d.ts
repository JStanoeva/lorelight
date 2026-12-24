import "react";

// React's style type only knows real CSS properties; this also allows custom ones like "--tilt"
declare module "react" {
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined;
  }
}
