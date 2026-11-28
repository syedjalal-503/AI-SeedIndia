/**
 * Decorative 3D scene: an isometric seed platform with orbiting stress rings.
 * Built from CSS transforms only, so it renders without WebGL.
 */
export default function Scene3D() {
  return (
    <div className="scene3d" aria-hidden="true">
      <div className="scene3d__stage">
        <div className="scene3d__orbit scene3d__orbit--outer" />
        <div className="scene3d__orbit scene3d__orbit--inner" />

        <div className="scene3d__seed">
          <span className="scene3d__seed-core" />
          <span className="scene3d__seed-leaf scene3d__seed-leaf--a" />
          <span className="scene3d__seed-leaf scene3d__seed-leaf--b" />
        </div>

        <div className="scene3d__platform">
          <div className="scene3d__platform-face">
            <div className="scene3d__grid" />
            <span className="scene3d__pin scene3d__pin--drought" />
            <span className="scene3d__pin scene3d__pin--flood" />
            <span className="scene3d__pin scene3d__pin--salinity" />
            <span className="scene3d__pin scene3d__pin--heat" />
          </div>
          <div className="scene3d__platform-side" />
        </div>

        <div className="scene3d__chip scene3d__chip--a">Drought</div>
        <div className="scene3d__chip scene3d__chip--b">Flood</div>
        <div className="scene3d__chip scene3d__chip--c">Salinity</div>
        <div className="scene3d__chip scene3d__chip--d">Heat</div>
      </div>
    </div>
  );
}
