export type Paint = string | CanvasGradient | CanvasPattern;
export type Brush = ReturnType<typeof createBrush>;

const FULL_TURN = Math.PI * 2;

// Short names for what every moving part draws with. A path is written as in an SVG file.
export function createBrush(context: CanvasRenderingContext2D) {
  context.lineCap = "round";
  context.lineJoin = "round";

  function fill(path: Path2D | string, paint: Paint) {
    context.fillStyle = paint;
    context.fill(typeof path === "string" ? new Path2D(path) : path);
  }

  function stroke(path: Path2D | string, paint: Paint, width = 1) {
    context.lineWidth = width;
    context.strokeStyle = paint;
    context.stroke(typeof path === "string" ? new Path2D(path) : path);
  }

  function oval(x: number, y: number, radiusX: number, radiusY: number, paint: Paint, angle = 0) {
    const path = new Path2D();
    path.ellipse(x, y, radiusX, radiusY, angle, 0, FULL_TURN);
    fill(path, paint);
  }

  function dot(x: number, y: number, radius: number, paint: Paint) {
    oval(x, y, radius, radius, paint);
  }

  // From the colour (#rrggbbaa) in the middle to nothing at the edge
  function glow(x: number, y: number, radius: number, color: string) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, `${color.slice(0, 7)}00`);
    dot(x, y, radius, gradient);
  }

  function wash(x1: number, y1: number, x2: number, y2: number, colors: string[]) {
    const gradient = context.createLinearGradient(x1, y1, x2, y2);
    colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color));
    return gradient;
  }

  // Inside draw(), 0 0 is the given point
  function at(x: number, y: number, scale: number, angle: number, draw: () => void, scaleY = scale) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.scale(scale, scaleY);
    draw();
    context.restore();
  }

  function star(x: number, y: number, radius: number, paint: Paint) {
    at(x, y, radius / 12, 0, () => fill("M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12", paint));
  }

  return { context, fill, stroke, oval, dot, glow, wash, at, star };
}
