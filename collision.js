/**
 * collision.js
 * Ported from collision.py - blade trail vs circle collision detection.
 */

const CollisionDetector = {
    /**
     * Point to segment distance (2D)
     */
    pointToSegmentDist(px, py, ax, ay, bx, by) {
        const dx = bx - ax, dy = by - ay;
        const lenSq = dx * dx + dy * dy;
        if (lenSq === 0) {
            const ex = px - ax, ey = py - ay;
            return Math.sqrt(ex * ex + ey * ey);
        }
        let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + t * dx, cy = ay + t * dy;
        const fx = px - cx, fy = py - cy;
        return Math.sqrt(fx * fx + fy * fy);
    },

    /**
     * Check if any segment in the trail passes through a circle at (cx, cy, r)
     */
    checkTrailVsCircle(trail, cx, cy, r) {
        if (trail.length < 2) return false;
        for (let i = 0; i < trail.length - 1; i++) {
            const [ax, ay] = trail[i];
            const [bx, by] = trail[i + 1];
            if (this.pointToSegmentDist(cx, cy, ax, ay, bx, by) < r) {
                return true;
            }
        }
        return false;
    },

    /**
     * Interpolate trail to ensure fast swipes don't skip over small circles.
     */
    interpolateTrail(trail, maxGap = 15.0) {
        if (trail.length < 2) return trail;
        const fine = [trail[0]];
        for (let i = 0; i < trail.length - 1; i++) {
            const [ax, ay] = trail[i];
            const [bx, by] = trail[i + 1];
            const dist = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2);
            if (dist > maxGap) {
                const steps = Math.ceil(dist / maxGap);
                for (let s = 1; s < steps; s++) {
                    const t = s / steps;
                    fine.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
                }
            }
            fine.push([bx, by]);
        }
        return fine;
    }
};
