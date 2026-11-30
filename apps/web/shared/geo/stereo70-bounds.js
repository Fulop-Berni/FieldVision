"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STEREO70_RO_BOUNDS = void 0;
exports.checkStereo70Bounds = checkStereo70Bounds;
/** Romanian Stereo 70 — expected Romania-wide envelope for agricultural cadastre. */
exports.STEREO70_RO_BOUNDS = {
    minX: 150_000,
    maxX: 850_000,
    minY: 50_000,
    maxY: 720_000,
};
function checkStereo70Bounds(x, y) {
    const { minX, maxX, minY, maxY } = exports.STEREO70_RO_BOUNDS;
    if (x < minX || x > maxX || y < minY || y > maxY) {
        return `Stereo 70 koordináta a várt ROM-tartományon kívül: E=${x}, N=${y}`;
    }
    return null;
}
//# sourceMappingURL=stereo70-bounds.js.map