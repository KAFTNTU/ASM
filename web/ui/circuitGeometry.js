export const STANDARD_GRID_UNITS = 10;
const DEFAULT_GRID = 20;
const COORD_EPS = 1e-6;
const STRAIGHT_ALIGN_EPS = 1.5;
const CROSSING_ENDPOINT_MARGIN = 3;
const T_JUNCTION_MARGIN = 1;
const POINT_MATCH_EPS = 1;
const JUNCTION_DEDUP_EPS = 2;
/** Outward side of a pin in the component's rotated world-space bounds. */
export function pinExitDirectionFromBounds(pinPos, bounds) {
    const dx = pinPos.x - (bounds.x + bounds.width / 2);
    const dy = pinPos.y - (bounds.y + bounds.height / 2);
    const halfW = Math.max(1, bounds.width / 2);
    const halfH = Math.max(1, bounds.height / 2);
    if (Math.abs(dx) / halfW >= Math.abs(dy) / halfH) {
        return { dx: dx >= 0 ? 1 : -1, dy: 0 };
    }
    return { dx: 0, dy: dy >= 0 ? 1 : -1 };
}
export function snapToGrid(value, grid = DEFAULT_GRID) {
    const step = Number.isFinite(grid) && grid > 0 ? grid : DEFAULT_GRID;
    return Math.round(value / step) * step;
}
export function defaultWireBendPoints(from, to, grid = DEFAULT_GRID) {
    if (Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)) {
        const midX = snapToGrid((from.x + to.x) / 2, grid);
        return [
            { x: midX, y: from.y },
            { x: midX, y: to.y },
        ];
    }
    const midY = snapToGrid((from.y + to.y) / 2, grid);
    return [
        { x: from.x, y: midY },
        { x: to.x, y: midY },
    ];
}
export function orthogonalRoutePoints(from, handles, to) {
    const anchors = [from, ...handles, to];
    const points = [{ x: from.x, y: from.y }];
    let current = from;
    for (const target of anchors.slice(1)) {
        if (current.x !== target.x && current.y !== target.y) {
            points.push({ x: target.x, y: current.y });
        }
        points.push({ x: target.x, y: target.y });
        current = target;
    }
    return simplifyOrthogonalPolyline(points);
}
export function orthogonalPathFromPoints(points) {
    if (!points.length)
        return "";
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let index = 1; index < points.length; index += 1) {
        const previous = points[index - 1];
        const point = points[index];
        if (Math.abs(point.y - previous.y) <= COORD_EPS)
            path += ` H ${point.x}`;
        else if (Math.abs(point.x - previous.x) <= COORD_EPS)
            path += ` V ${point.y}`;
        else
            path += ` L ${point.x} ${point.y}`;
    }
    return path;
}
export function routeCornerHandles(points) {
    const handles = [];
    for (let index = 1; index < points.length - 1; index += 1) {
        const previous = points[index - 1];
        const point = points[index];
        const next = points[index + 1];
        const turns = (Math.abs(previous.x - point.x) <= COORD_EPS && Math.abs(next.y - point.y) <= COORD_EPS) ||
            (Math.abs(previous.y - point.y) <= COORD_EPS && Math.abs(next.x - point.x) <= COORD_EPS);
        if (turns)
            handles.push({ x: point.x, y: point.y });
    }
    return handles;
}
function normalizePinExitDirection(dir) {
    if (!dir)
        return null;
    const rawDx = Number(dir.dx) || 0;
    const rawDy = Number(dir.dy) || 0;
    if (rawDx === 0 && rawDy === 0)
        return null;
    if (Math.abs(rawDx) >= Math.abs(rawDy)) {
        return { dx: (rawDx > 0 ? 1 : -1), dy: 0 };
    }
    return { dx: 0, dy: (rawDy > 0 ? 1 : -1) };
}
function stepOutAlongAxis(coord, dir, stub, grid) {
    const step = Number.isFinite(grid) && grid > 0 ? grid : DEFAULT_GRID;
    let snapped = snapToGrid(coord + dir * stub, step);
    if ((snapped - coord) * dir < Math.min(stub * 0.5, 10)) {
        snapped += dir * step;
    }
    return Object.is(snapped, -0) ? 0 : snapped;
}
function clampValue(value, min, max) {
    return Math.min(Math.max(value, min), max);
}
function straightLineBendPoints(from, to, grid) {
    if (Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)) {
        const minX = Math.min(from.x, to.x);
        const maxX = Math.max(from.x, to.x);
        const midX = clampValue(snapToGrid((from.x + to.x) / 2, grid), minX, maxX);
        return [
            { x: midX, y: from.y },
            { x: midX, y: to.y },
        ];
    }
    const minY = Math.min(from.y, to.y);
    const maxY = Math.max(from.y, to.y);
    const midY = clampValue(snapToGrid((from.y + to.y) / 2, grid), minY, maxY);
    return [
        { x: from.x, y: midY },
        { x: to.x, y: midY },
    ];
}
function routeBackwardHorizontalToVertical(from, fdx, to, tdy, stub, grid) {
    const fromGoesBack = (to.x - from.x) * fdx < -1;
    const toGoesBack = (from.y - to.y) * tdy < -1;
    if (!fromGoesBack && !toGoesBack) {
        return [{ x: to.x, y: from.y }];
    }
    if (!fromGoesBack && toGoesBack) {
        let entryY = stepOutAlongAxis(to.y, tdy, stub, grid);
        if (Math.abs(entryY - from.y) <= COORD_EPS) {
            entryY = stepOutAlongAxis(from.y, tdy, stub, grid);
        }
        const dxSpan = Math.abs(to.x - from.x);
        let turnX;
        if (dxSpan >= stub * 2) {
            const boundA = from.x + fdx * Math.min(stub, dxSpan * 0.25);
            const boundB = to.x - fdx * Math.min(stub, dxSpan * 0.25);
            turnX = clampValue(snapToGrid((from.x + to.x) / 2, grid), Math.min(boundA, boundB), Math.max(boundA, boundB));
        }
        else {
            turnX = clampValue(snapToGrid((from.x + to.x) / 2, grid), Math.min(from.x, to.x), Math.max(from.x, to.x));
            if (Math.abs(turnX - to.x) <= COORD_EPS) {
                turnX = (from.x + to.x) / 2;
            }
            if (dxSpan <= STRAIGHT_ALIGN_EPS) {
                // Same column: a mid turn would collapse into a straight run through the target body.
                turnX = stepOutAlongAxis(from.x, fdx, stub, grid);
            }
        }
        return [
            { x: turnX, y: from.y },
            { x: turnX, y: entryY },
            { x: to.x, y: entryY },
        ];
    }
    if (fromGoesBack && !toGoesBack) {
        let exitX = stepOutAlongAxis(from.x, fdx, stub, grid);
        if (Math.abs(exitX - to.x) <= COORD_EPS) {
            exitX = stepOutAlongAxis(to.x, fdx, stub, grid);
        }
        const dySpan = Math.abs(from.y - to.y);
        let turnY;
        if (dySpan >= stub * 2) {
            const boundA = to.y + tdy * Math.min(stub, dySpan * 0.25);
            const boundB = from.y - tdy * Math.min(stub, dySpan * 0.25);
            turnY = clampValue(snapToGrid((from.y + to.y) / 2, grid), Math.min(boundA, boundB), Math.max(boundA, boundB));
        }
        else {
            turnY = clampValue(snapToGrid((from.y + to.y) / 2, grid), Math.min(from.y, to.y), Math.max(from.y, to.y));
            if (Math.abs(turnY - to.y) <= COORD_EPS) {
                turnY = (from.y + to.y) / 2;
            }
            if (dySpan <= STRAIGHT_ALIGN_EPS) {
                // Same row: a mid turn would collapse into a straight run back through the source body.
                turnY = stepOutAlongAxis(to.y, tdy, stub, grid);
            }
        }
        return [
            { x: exitX, y: from.y },
            { x: exitX, y: turnY },
            { x: to.x, y: turnY },
        ];
    }
    const exitX = stepOutAlongAxis(from.x, fdx, stub, grid);
    const entryY = stepOutAlongAxis(to.y, tdy, stub, grid);
    return [
        { x: exitX, y: from.y },
        { x: exitX, y: entryY },
        { x: to.x, y: entryY },
    ];
}
function routeSingleBackwardRaw(from, fDir, to, stub, grid) {
    if (fDir.dx !== 0) {
        const fdx = fDir.dx;
        const exitX = stepOutAlongAxis(from.x, fdx, stub, grid);
        if (Math.abs(to.y - from.y) >= stub * 1.5) {
            return [
                { x: exitX, y: from.y },
                { x: exitX, y: to.y },
            ];
        }
        const detourY = to.y < from.y
            ? snapToGrid(Math.min(from.y, to.y) - stub * 2, grid)
            : snapToGrid(Math.max(from.y, to.y) + stub * 2, grid);
        return [
            { x: exitX, y: from.y },
            { x: exitX, y: detourY },
            { x: to.x, y: detourY },
        ];
    }
    const fdy = fDir.dy;
    const exitY = stepOutAlongAxis(from.y, fdy, stub, grid);
    if (Math.abs(to.x - from.x) >= stub * 1.5) {
        return [
            { x: from.x, y: exitY },
            { x: to.x, y: exitY },
        ];
    }
    const detourX = to.x < from.x
        ? snapToGrid(Math.min(from.x, to.x) - stub * 2, grid)
        : snapToGrid(Math.max(from.x, to.x) + stub * 2, grid);
    return [
        { x: from.x, y: exitY },
        { x: detourX, y: exitY },
        { x: detourX, y: to.y },
    ];
}
export function routeWireWithPinDirections(from, to, fromDir, toDir, grid = DEFAULT_GRID, context) {
    const step = Number.isFinite(grid) && grid > 0 ? grid : DEFAULT_GRID;
    const stub = Math.max(snapToGrid(step, step) || 20, 20);
    const fDir = normalizePinExitDirection(fromDir);
    const tDir = normalizePinExitDirection(toDir);
    if (!fDir && !tDir) {
        const base = defaultWireBendPoints(from, to, step);
        if (!context || (!context.obstacles?.length && !context.existingWires?.length)) {
            return base;
        }
        return selectBestObstacleAwareRoute(from, to, null, null, step, stub, base, context);
    }
    if (Math.hypot(to.x - from.x, to.y - from.y) <= STRAIGHT_ALIGN_EPS) {
        return straightLineBendPoints(from, to, step);
    }
    // Rule 1a (Highest priority): Straight vertical line when pins share the same vertical column
    // unless an exit direction strictly opposes vertical travel through a component body.
    if (Math.abs(from.x - to.x) <= STRAIGHT_ALIGN_EPS) {
        const fBlocksVertical = (fDir?.dy ?? 0) * (to.y - from.y) < -1;
        const tBlocksVertical = (tDir?.dy ?? 0) * (from.y - to.y) < -1;
        if (!fBlocksVertical && !tBlocksVertical) {
            const minY = Math.min(from.y, to.y);
            const maxY = Math.max(from.y, to.y);
            const midY = clampValue(snapToGrid((from.y + to.y) / 2, step), minY, maxY);
            const straightVertical = [
                { x: from.x, y: midY },
                { x: to.x, y: midY },
            ];
            if (!context || (!context.obstacles?.length && !context.existingWires?.length)) {
                return straightVertical;
            }
            return selectBestObstacleAwareRoute(from, to, fDir, tDir, step, stub, straightVertical, context);
        }
    }
    // Rule 1b (Highest priority): Straight horizontal line when pins share the same horizontal row
    // unless an exit direction strictly opposes horizontal travel through a component body.
    if (Math.abs(from.y - to.y) <= STRAIGHT_ALIGN_EPS) {
        const fBlocksHorizontal = (fDir?.dx ?? 0) * (to.x - from.x) < -1;
        const tBlocksHorizontal = (tDir?.dx ?? 0) * (from.x - to.x) < -1;
        if (!fBlocksHorizontal && !tBlocksHorizontal) {
            const minX = Math.min(from.x, to.x);
            const maxX = Math.max(from.x, to.x);
            const midX = clampValue(snapToGrid((from.x + to.x) / 2, step), minX, maxX);
            const straightHorizontal = [
                { x: midX, y: from.y },
                { x: midX, y: to.y },
            ];
            if (!context || (!context.obstacles?.length && !context.existingWires?.length)) {
                return straightHorizontal;
            }
            return selectBestObstacleAwareRoute(from, to, fDir, tDir, step, stub, straightHorizontal, context);
        }
    }
    // Rule 2: Clean 1-corner L-route or symmetric 2-corner Z-route when neither pin goes backward
    // through its component body; step outward with a stub ONLY when routing behind a pin.
    const fromGoesBack = fDir
        ? fDir.dx !== 0
            ? (to.x - from.x) * fDir.dx < -1
            : (to.y - from.y) * fDir.dy < -1
        : false;
    const toGoesBack = tDir
        ? tDir.dx !== 0
            ? (from.x - to.x) * tDir.dx < -1
            : (from.y - to.y) * tDir.dy < -1
        : false;
    let rawHandles;
    if (!fromGoesBack && !toGoesBack) {
        if (fDir && fDir.dx !== 0 && (!tDir || tDir.dy !== 0)) {
            rawHandles = [{ x: to.x, y: from.y }];
        }
        else if (fDir && fDir.dy !== 0 && (!tDir || tDir.dx !== 0)) {
            rawHandles = [{ x: from.x, y: to.y }];
        }
        else if (!fDir && tDir && tDir.dx !== 0) {
            rawHandles = [{ x: from.x, y: to.y }];
        }
        else if (!fDir && tDir && tDir.dy !== 0) {
            rawHandles = [{ x: to.x, y: from.y }];
        }
        else if (fDir && tDir && fDir.dx !== 0 && tDir.dx !== 0) {
            const minX = Math.min(from.x, to.x);
            const maxX = Math.max(from.x, to.x);
            const midX = clampValue(snapToGrid((from.x + to.x) / 2, step), minX, maxX);
            rawHandles = [
                { x: midX, y: from.y },
                { x: midX, y: to.y },
            ];
        }
        else {
            const minY = Math.min(from.y, to.y);
            const maxY = Math.max(from.y, to.y);
            const midY = clampValue(snapToGrid((from.y + to.y) / 2, step), minY, maxY);
            rawHandles = [
                { x: from.x, y: midY },
                { x: to.x, y: midY },
            ];
        }
    }
    else if (fDir && !tDir) {
        rawHandles = routeSingleBackwardRaw(from, fDir, to, stub, step);
    }
    else if (!fDir && tDir) {
        rawHandles = routeSingleBackwardRaw(to, tDir, from, stub, step).slice().reverse();
    }
    else {
        const fd = fDir;
        const td = tDir;
        if (fd.dx !== 0 && td.dx !== 0) {
            const fdx = fd.dx;
            const tdx = td.dx;
            const exitX = stepOutAlongAxis(from.x, fdx, stub, step);
            const entryX = stepOutAlongAxis(to.x, tdx, stub, step);
            if (fdx === -tdx) {
                const channelY = Math.abs(to.y - from.y) >= stub * 2
                    ? snapToGrid((from.y + to.y) / 2, step)
                    : to.y <= from.y
                        ? snapToGrid(Math.min(from.y, to.y) - stub * 2, step)
                        : snapToGrid(Math.max(from.y, to.y) + stub * 2, step);
                rawHandles = [
                    { x: exitX, y: from.y },
                    { x: exitX, y: channelY },
                    { x: entryX, y: channelY },
                    { x: entryX, y: to.y },
                ];
            }
            else {
                if (Math.abs(to.y - from.y) >= stub * 2) {
                    const outerX = fdx > 0 ? Math.max(exitX, entryX) : Math.min(exitX, entryX);
                    rawHandles = [
                        { x: outerX, y: from.y },
                        { x: outerX, y: to.y },
                    ];
                }
                else {
                    let adjExitX = exitX;
                    let adjEntryX = entryX;
                    if (Math.abs(adjExitX - adjEntryX) <= COORD_EPS) {
                        if ((from.x - to.x) * fdx >= 0)
                            adjExitX += fdx * step;
                        else
                            adjEntryX += tdx * step;
                    }
                    const channelY = to.y <= from.y
                        ? snapToGrid(Math.min(from.y, to.y) - stub * 2, step)
                        : snapToGrid(Math.max(from.y, to.y) + stub * 2, step);
                    rawHandles = [
                        { x: adjExitX, y: from.y },
                        { x: adjExitX, y: channelY },
                        { x: adjEntryX, y: channelY },
                        { x: adjEntryX, y: to.y },
                    ];
                }
            }
        }
        else if (fd.dy !== 0 && td.dy !== 0) {
            const fdy = fd.dy;
            const tdy = td.dy;
            const exitY = stepOutAlongAxis(from.y, fdy, stub, step);
            const entryY = stepOutAlongAxis(to.y, tdy, stub, step);
            if (fdy === -tdy) {
                const channelX = Math.abs(to.x - from.x) >= stub * 2
                    ? snapToGrid((from.x + to.x) / 2, step)
                    : to.x <= from.x
                        ? snapToGrid(Math.min(from.x, to.x) - stub * 2, step)
                        : snapToGrid(Math.max(from.x, to.x) + stub * 2, step);
                rawHandles = [
                    { x: from.x, y: exitY },
                    { x: channelX, y: exitY },
                    { x: channelX, y: entryY },
                    { x: to.x, y: entryY },
                ];
            }
            else {
                if (Math.abs(to.x - from.x) >= stub * 2) {
                    const outerY = fdy > 0 ? Math.max(exitY, entryY) : Math.min(exitY, entryY);
                    rawHandles = [
                        { x: from.x, y: outerY },
                        { x: to.x, y: outerY },
                    ];
                }
                else {
                    let adjExitY = exitY;
                    let adjEntryY = entryY;
                    if (Math.abs(adjExitY - adjEntryY) <= COORD_EPS) {
                        if ((from.y - to.y) * fdy >= 0)
                            adjExitY += fdy * step;
                        else
                            adjEntryY += tdy * step;
                    }
                    const channelX = to.x <= from.x
                        ? snapToGrid(Math.min(from.x, to.x) - stub * 2, step)
                        : snapToGrid(Math.max(from.x, to.x) + stub * 2, step);
                    rawHandles = [
                        { x: from.x, y: adjExitY },
                        { x: channelX, y: adjExitY },
                        { x: channelX, y: adjEntryY },
                        { x: to.x, y: adjEntryY },
                    ];
                }
            }
        }
        else if (fd.dx !== 0 && td.dy !== 0) {
            rawHandles = routeBackwardHorizontalToVertical(from, fd.dx, to, td.dy, stub, step);
        }
        else {
            rawHandles = routeBackwardHorizontalToVertical(to, td.dx, from, fd.dy, stub, step)
                .slice()
                .reverse();
        }
    }
    const routed = simplifyOrthogonalPolyline(orthogonalRoutePoints(from, rawHandles, to));
    const corners = routeCornerHandles(routed);
    const baseResult = corners.length > 0 ? corners : straightLineBendPoints(from, to, step);
    if (!context || (!context.obstacles?.length && !context.existingWires?.length)) {
        return baseResult;
    }
    return selectBestObstacleAwareRoute(from, to, fDir, tDir, step, stub, baseResult, context);
}
const SEG_BUCKET_SIZE = 64;
/** Skip empty space on long spans, and never increment an unsafe bucket index. */
function* segmentBucketsInRange(buckets, first, last) {
    if (buckets.size === 0 || first > last)
        return;
    if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && last - first <= Math.max(8, buckets.size)) {
        for (let key = first; key <= last; key += 1) {
            const list = buckets.get(key);
            if (list)
                yield list;
        }
        return;
    }
    for (const [key, list] of buckets) {
        if (key >= first && key <= last)
            yield list;
    }
}
function buildSpatialSegIndex(existingWires, from, to, clipMinX = -Infinity, clipMaxX = Infinity, clipMinY = -Infinity, clipMaxY = Infinity) {
    const horizByYBucket = new Map();
    const vertByXBucket = new Map();
    const near = (p, q) => Math.abs(p.x - q.x) <= POINT_MATCH_EPS && Math.abs(p.y - q.y) <= POINT_MATCH_EPS;
    for (const ew of existingWires ?? []) {
        const simplified = simplifyOrthogonalPolyline(ew.points);
        if (simplified.length >= 2) {
            const s = simplified[0];
            const e = simplified[simplified.length - 1];
            if ((near(s, from) && near(e, to)) || (near(s, to) && near(e, from)))
                continue;
        }
        const sameNet = Boolean(ew.sameNet);
        for (let i = 1; i < simplified.length; i += 1) {
            const a = simplified[i - 1];
            const b = simplified[i];
            if (Math.abs(a.x - b.x) <= COORD_EPS && Math.abs(a.y - b.y) <= COORD_EPS)
                continue;
            if (Math.abs(a.y - b.y) <= COORD_EPS) {
                const minX = Math.min(a.x, b.x);
                const maxX = Math.max(a.x, b.x);
                const y = a.y;
                if (maxX < clipMinX || minX > clipMaxX || y < clipMinY || y > clipMaxY)
                    continue;
                const bk = Math.floor(y / SEG_BUCKET_SIZE);
                let list = horizByYBucket.get(bk);
                if (!list) {
                    list = [];
                    horizByYBucket.set(bk, list);
                }
                list.push({ minX, maxX, y, sameNet });
            }
            else if (Math.abs(a.x - b.x) <= COORD_EPS) {
                const x = a.x;
                const minY = Math.min(a.y, b.y);
                const maxY = Math.max(a.y, b.y);
                if (x < clipMinX || x > clipMaxX || maxY < clipMinY || minY > clipMaxY)
                    continue;
                const bk = Math.floor(x / SEG_BUCKET_SIZE);
                let list = vertByXBucket.get(bk);
                if (!list) {
                    list = [];
                    vertByXBucket.set(bk, list);
                }
                list.push({ x, minY, maxY, sameNet });
            }
        }
    }
    return { horizByYBucket, vertByXBucket };
}
function evaluateCandidatePolyline(pts, fDir, tDir, obstacles, segIndex, preferenceBonus = 0, cutoffScore = Infinity) {
    let obstacleHits = 0;
    let insideObstacleLen = 0;
    let diffNetOverlapHits = 0;
    let diffNetOverlapLen = 0;
    let sameNetOverlapLen = 0;
    let crossings = 0;
    let sameNetCrossings = 0;
    let pinViolations = 0;
    let totalLen = 0;
    if (pts.length >= 2) {
        if (fDir) {
            const dx0 = pts[1].x - pts[0].x;
            const dy0 = pts[1].y - pts[0].y;
            if (dx0 * fDir.dx + dy0 * fDir.dy < -0.5)
                pinViolations += 1;
        }
        if (tDir) {
            const dxL = pts[pts.length - 2].x - pts[pts.length - 1].x;
            const dyL = pts[pts.length - 2].y - pts[pts.length - 1].y;
            if (dxL * tDir.dx + dyL * tDir.dy < -0.5)
                pinViolations += 1;
        }
    }
    for (let i = 1; i < pts.length; i += 1) {
        totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    const corners = Math.max(0, pts.length - 2);
    const baseScore = pinViolations * 55000 + corners * 48 + totalLen - preferenceBonus;
    if (baseScore >= cutoffScore) {
        return {
            obstacleHits,
            insideObstacleLen,
            diffNetOverlapHits,
            diffNetOverlapLen,
            sameNetOverlapLen,
            crossings,
            sameNetCrossings,
            pinViolations,
            corners,
            totalLen,
            score: baseScore,
        };
    }
    for (let i = 1; i < pts.length; i += 1) {
        const a = pts[i - 1];
        const b = pts[i];
        const isHoriz = Math.abs(a.y - b.y) <= COORD_EPS;
        const isVert = Math.abs(a.x - b.x) <= COORD_EPS;
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen <= COORD_EPS || (!isHoriz && !isVert))
            continue;
        const isFirst = i === 1;
        const isLast = i === pts.length - 1;
        for (const obs of obstacles) {
            const ox1 = obs.x;
            const ox2 = obs.x + obs.width;
            const oy1 = obs.y;
            const oy2 = obs.y + obs.height;
            if (isHoriz) {
                if (a.y < oy1 - 0.5 || a.y > oy2 + 0.5)
                    continue;
                const ovMin = Math.max(Math.min(a.x, b.x), ox1);
                const ovMax = Math.min(Math.max(a.x, b.x), ox2);
                const ov = ovMax - ovMin;
                if (ov <= 0.5)
                    continue;
                const allowedStartStub = isFirst &&
                    ov <= 18 &&
                    a.x >= ox1 - 2 &&
                    a.x <= ox2 + 2 &&
                    a.y >= oy1 - 2 &&
                    a.y <= oy2 + 2 &&
                    (b.x < ox1 - 0.5 || b.x > ox2 + 0.5);
                const allowedEndStub = isLast &&
                    ov <= 18 &&
                    b.x >= ox1 - 2 &&
                    b.x <= ox2 + 2 &&
                    b.y >= oy1 - 2 &&
                    b.y <= oy2 + 2 &&
                    (a.x < ox1 - 0.5 || a.x > ox2 + 0.5);
                if (!allowedStartStub && !allowedEndStub) {
                    obstacleHits += 1;
                    insideObstacleLen += ov;
                }
            }
            else {
                if (a.x < ox1 - 0.5 || a.x > ox2 + 0.5)
                    continue;
                const ovMin = Math.max(Math.min(a.y, b.y), oy1);
                const ovMax = Math.min(Math.max(a.y, b.y), oy2);
                const ov = ovMax - ovMin;
                if (ov <= 0.5)
                    continue;
                const allowedStartStub = isFirst &&
                    ov <= 18 &&
                    a.x >= ox1 - 2 &&
                    a.x <= ox2 + 2 &&
                    a.y >= oy1 - 2 &&
                    a.y <= oy2 + 2 &&
                    (b.y < oy1 - 0.5 || b.y > oy2 + 0.5);
                const allowedEndStub = isLast &&
                    ov <= 18 &&
                    b.x >= ox1 - 2 &&
                    b.x <= ox2 + 2 &&
                    b.y >= oy1 - 2 &&
                    b.y <= oy2 + 2 &&
                    (a.y < oy1 - 0.5 || a.y > oy2 + 0.5);
                if (!allowedStartStub && !allowedEndStub) {
                    obstacleHits += 1;
                    insideObstacleLen += ov;
                }
            }
        }
        if (baseScore +
            obstacleHits * 120000 +
            insideObstacleLen * 1200 +
            diffNetOverlapHits * 24000 +
            diffNetOverlapLen * 220 +
            sameNetOverlapLen * 8 +
            crossings * 160 +
            sameNetCrossings * 55 >=
            cutoffScore) {
            break;
        }
        if (isHoriz) {
            const minX = Math.min(a.x, b.x);
            const maxX = Math.max(a.x, b.x);
            const y = a.y;
            const yb0 = Math.floor((y - 1.2) / SEG_BUCKET_SIZE);
            const yb1 = Math.floor((y + 1.2) / SEG_BUCKET_SIZE);
            for (const hList of segmentBucketsInRange(segIndex.horizByYBucket, yb0, yb1)) {
                for (const es of hList) {
                    if (Math.abs(y - es.y) > 1.2)
                        continue;
                    const ov = Math.min(maxX, es.maxX) - Math.max(minX, es.minX);
                    if (ov > 1.5) {
                        if (es.sameNet)
                            sameNetOverlapLen += ov;
                        else {
                            diffNetOverlapHits += 1;
                            diffNetOverlapLen += ov;
                        }
                    }
                }
            }
            if (maxX - minX > 3) {
                const xb0 = Math.floor((minX + 1.5) / SEG_BUCKET_SIZE);
                const xb1 = Math.floor((maxX - 1.5) / SEG_BUCKET_SIZE);
                for (const vList of segmentBucketsInRange(segIndex.vertByXBucket, xb0, xb1)) {
                    for (const es of vList) {
                        if (es.x > minX + 1.5 && es.x < maxX - 1.5 && y > es.minY + 1.5 && y < es.maxY - 1.5) {
                            if (es.sameNet)
                                sameNetCrossings += 1;
                            else
                                crossings += 1;
                        }
                    }
                }
            }
        }
        else if (isVert) {
            const x = a.x;
            const minY = Math.min(a.y, b.y);
            const maxY = Math.max(a.y, b.y);
            const xb0 = Math.floor((x - 1.2) / SEG_BUCKET_SIZE);
            const xb1 = Math.floor((x + 1.2) / SEG_BUCKET_SIZE);
            for (const vList of segmentBucketsInRange(segIndex.vertByXBucket, xb0, xb1)) {
                for (const es of vList) {
                    if (Math.abs(x - es.x) > 1.2)
                        continue;
                    const ov = Math.min(maxY, es.maxY) - Math.max(minY, es.minY);
                    if (ov > 1.5) {
                        if (es.sameNet)
                            sameNetOverlapLen += ov;
                        else {
                            diffNetOverlapHits += 1;
                            diffNetOverlapLen += ov;
                        }
                    }
                }
            }
            if (maxY - minY > 3) {
                const yb0 = Math.floor((minY + 1.5) / SEG_BUCKET_SIZE);
                const yb1 = Math.floor((maxY - 1.5) / SEG_BUCKET_SIZE);
                for (const hList of segmentBucketsInRange(segIndex.horizByYBucket, yb0, yb1)) {
                    for (const es of hList) {
                        if (x > es.minX + 1.5 && x < es.maxX - 1.5 && es.y > minY + 1.5 && es.y < maxY - 1.5) {
                            if (es.sameNet)
                                sameNetCrossings += 1;
                            else
                                crossings += 1;
                        }
                    }
                }
            }
        }
        if (baseScore +
            obstacleHits * 120000 +
            insideObstacleLen * 1200 +
            diffNetOverlapHits * 24000 +
            diffNetOverlapLen * 220 +
            sameNetOverlapLen * 8 +
            crossings * 160 +
            sameNetCrossings * 55 >=
            cutoffScore) {
            break;
        }
    }
    const score = baseScore +
        obstacleHits * 120000 +
        insideObstacleLen * 1200 +
        diffNetOverlapHits * 24000 +
        diffNetOverlapLen * 220 +
        sameNetOverlapLen * 8 +
        crossings * 160 +
        sameNetCrossings * 55;
    return {
        obstacleHits,
        insideObstacleLen,
        diffNetOverlapHits,
        diffNetOverlapLen,
        sameNetOverlapLen,
        crossings,
        sameNetCrossings,
        pinViolations,
        corners,
        totalLen,
        score,
    };
}
function selectBestObstacleAwareRoute(from, to, fDir, tDir, step, stub, baseHandles, context) {
    const obstacles = context.obstacles ?? [];
    const regionPad = 240;
    const rMinX = Math.min(from.x, to.x) - regionPad;
    const rMaxX = Math.max(from.x, to.x) + regionPad;
    const rMinY = Math.min(from.y, to.y) - regionPad;
    const rMaxY = Math.max(from.y, to.y) + regionPad;
    const localObstacles = obstacles.filter((o) => o.x + o.width >= rMinX && o.x <= rMaxX && o.y + o.height >= rMinY && o.y <= rMaxY);
    let clipMinX = rMinX - 60;
    let clipMaxX = rMaxX + 60;
    let clipMinY = rMinY - 60;
    let clipMaxY = rMaxY + 60;
    for (const obs of localObstacles) {
        clipMinX = Math.min(clipMinX, obs.x - 60);
        clipMaxX = Math.max(clipMaxX, obs.x + obs.width + 60);
        clipMinY = Math.min(clipMinY, obs.y - 60);
        clipMaxY = Math.max(clipMaxY, obs.y + obs.height + 60);
    }
    const segIndex = buildSpatialSegIndex(context.existingWires, from, to, clipMinX, clipMaxX, clipMinY, clipMaxY);
    const evalObstacles = obstacles.filter((o) => o.x + o.width >= clipMinX && o.x <= clipMaxX && o.y + o.height >= clipMinY && o.y <= clipMaxY);
    const basePoly = simplifyOrthogonalPolyline(orthogonalRoutePoints(from, baseHandles, to));
    const baseMetrics = evaluateCandidatePolyline(basePoly, fDir, tDir, evalObstacles, segIndex, 12);
    if (baseMetrics.obstacleHits === 0 &&
        baseMetrics.diffNetOverlapHits === 0 &&
        baseMetrics.sameNetOverlapLen <= 1.5 &&
        baseMetrics.pinViolations === 0 &&
        baseMetrics.crossings === 0 &&
        baseMetrics.sameNetCrossings === 0) {
        return baseHandles;
    }
    const addCoord = (set, v) => {
        if (Number.isFinite(v))
            set.add(snapToGrid(v, step));
    };
    const ys = new Set();
    const xs = new Set();
    addCoord(ys, from.y);
    addCoord(ys, to.y);
    addCoord(ys, (from.y + to.y) / 2);
    addCoord(xs, from.x);
    addCoord(xs, to.x);
    addCoord(xs, (from.x + to.x) / 2);
    const margins = [Math.max(step, 14), Math.max(step * 2, 24), Math.max(step * 3, 34)];
    let allObsMinX = Infinity;
    let allObsMaxX = -Infinity;
    let allObsMinY = Infinity;
    let allObsMaxY = -Infinity;
    for (const obs of localObstacles) {
        allObsMinX = Math.min(allObsMinX, obs.x);
        allObsMaxX = Math.max(allObsMaxX, obs.x + obs.width);
        allObsMinY = Math.min(allObsMinY, obs.y);
        allObsMaxY = Math.max(allObsMaxY, obs.y + obs.height);
        for (const m of margins) {
            addCoord(ys, obs.y - m);
            addCoord(ys, obs.y + obs.height + m);
            addCoord(xs, obs.x - m);
            addCoord(xs, obs.x + obs.width + m);
        }
    }
    if (Number.isFinite(allObsMinX)) {
        addCoord(ys, allObsMinY - 20);
        addCoord(ys, allObsMaxY + 24);
        addCoord(xs, allObsMinX - 20);
        addCoord(xs, allObsMaxX + 20);
    }
    const candidateHandlesList = [
        [{ x: to.x, y: from.y }],
        [{ x: from.x, y: to.y }],
    ];
    for (const cx of xs) {
        candidateHandlesList.push([
            { x: cx, y: from.y },
            { x: cx, y: to.y },
        ]);
    }
    for (const cy of ys) {
        candidateHandlesList.push([
            { x: from.x, y: cy },
            { x: to.x, y: cy },
        ]);
    }
    const stubDistances = Array.from(new Set([Math.max(step, 10), stub, stub + step]));
    const exitPoints = [{ x: from.x, y: from.y }];
    const entryPoints = [{ x: to.x, y: to.y }];
    if (fDir) {
        for (const d of stubDistances) {
            exitPoints.push(fDir.dx !== 0
                ? { x: stepOutAlongAxis(from.x, fDir.dx, d, step), y: from.y }
                : { x: from.x, y: stepOutAlongAxis(from.y, fDir.dy, d, step) });
        }
    }
    if (tDir) {
        for (const d of stubDistances) {
            entryPoints.push(tDir.dx !== 0
                ? { x: stepOutAlongAxis(to.x, tDir.dx, d, step), y: to.y }
                : { x: to.x, y: stepOutAlongAxis(to.y, tDir.dy, d, step) });
        }
    }
    // Also include obstacle clearance columns/rows when routing straight out of facing pins around a middle obstacle.
    for (const obs of localObstacles) {
        const clearL = snapToGrid(obs.x - Math.max(step, 14), step);
        const clearR = snapToGrid(obs.x + obs.width + Math.max(step, 14), step);
        const clearT = snapToGrid(obs.y - Math.max(step, 14), step);
        const clearB = snapToGrid(obs.y + obs.height + Math.max(step, 20), step);
        if (!fDir || fDir.dx === 0 || (clearL - from.x) * fDir.dx > 0)
            exitPoints.push({ x: clearL, y: from.y });
        if (!fDir || fDir.dx === 0 || (clearR - from.x) * fDir.dx > 0)
            exitPoints.push({ x: clearR, y: from.y });
        if (!fDir || fDir.dy === 0 || (clearT - from.y) * fDir.dy > 0)
            exitPoints.push({ x: from.x, y: clearT });
        if (!fDir || fDir.dy === 0 || (clearB - from.y) * fDir.dy > 0)
            exitPoints.push({ x: from.x, y: clearB });
        if (!tDir || tDir.dx === 0 || (clearL - to.x) * tDir.dx > 0)
            entryPoints.push({ x: clearL, y: to.y });
        if (!tDir || tDir.dx === 0 || (clearR - to.x) * tDir.dx > 0)
            entryPoints.push({ x: clearR, y: to.y });
        if (!tDir || tDir.dy === 0 || (clearT - to.y) * tDir.dy > 0)
            entryPoints.push({ x: to.x, y: clearT });
        if (!tDir || tDir.dy === 0 || (clearB - to.y) * tDir.dy > 0)
            entryPoints.push({ x: to.x, y: clearB });
    }
    // Deduplicate exit & entry points
    const dedupPts = (arr) => {
        const out = [];
        for (const p of arr) {
            if (!out.some((u) => Math.abs(u.x - p.x) <= COORD_EPS && Math.abs(u.y - p.y) <= COORD_EPS)) {
                out.push(p);
            }
        }
        return out.slice(0, 8);
    };
    const uniqueExits = dedupPts(exitPoints);
    const uniqueEntries = dedupPts(entryPoints);
    for (const ex of uniqueExits) {
        for (const en of uniqueEntries) {
            candidateHandlesList.push([ex, { x: en.x, y: ex.y }, en]);
            candidateHandlesList.push([ex, { x: ex.x, y: en.y }, en]);
            for (const cy of ys) {
                candidateHandlesList.push([ex, { x: ex.x, y: cy }, { x: en.x, y: cy }, en]);
            }
            for (const cx of xs) {
                candidateHandlesList.push([ex, { x: cx, y: ex.y }, { x: cx, y: en.y }, en]);
            }
        }
    }
    let bestPoly = basePoly;
    let bestScore = baseMetrics.score;
    const seenPolyKeys = new Set();
    const polyKey = (pts) => {
        let s = "";
        for (let i = 0; i < pts.length; i += 1) {
            s += `${Math.round(pts[i].x * 2)},${Math.round(pts[i].y * 2)};`;
        }
        return s;
    };
    seenPolyKeys.add(polyKey(basePoly));
    // Cap corridor candidate lines when dozens of components cluster locally, keeping the closest lines to [from, to].
    const midRefX = (from.x + to.x) / 2;
    const midRefY = (from.y + to.y) / 2;
    const cappedXs = xs.size <= 24 ? Array.from(xs) : Array.from(xs).sort((a, b) => Math.abs(a - midRefX) - Math.abs(b - midRefX)).slice(0, 24);
    const cappedYs = ys.size <= 24 ? Array.from(ys) : Array.from(ys).sort((a, b) => Math.abs(a - midRefY) - Math.abs(b - midRefY)).slice(0, 24);
    candidateHandlesList.length = 0;
    candidateHandlesList.push([{ x: to.x, y: from.y }], [{ x: from.x, y: to.y }]);
    for (const cx of cappedXs) {
        candidateHandlesList.push([{ x: cx, y: from.y }, { x: cx, y: to.y }]);
    }
    for (const cy of cappedYs) {
        candidateHandlesList.push([{ x: from.x, y: cy }, { x: to.x, y: cy }]);
    }
    for (const ex of uniqueExits) {
        for (const en of uniqueEntries) {
            candidateHandlesList.push([ex, { x: en.x, y: ex.y }, en]);
            candidateHandlesList.push([ex, { x: ex.x, y: en.y }, en]);
            for (const cy of cappedYs) {
                candidateHandlesList.push([ex, { x: ex.x, y: cy }, { x: en.x, y: cy }, en]);
            }
            for (const cx of cappedXs) {
                candidateHandlesList.push([ex, { x: cx, y: ex.y }, { x: cx, y: en.y }, en]);
            }
        }
    }
    for (const candHandles of candidateHandlesList) {
        const poly = simplifyOrthogonalPolyline(orthogonalRoutePoints(from, candHandles, to));
        if (poly.length < 2)
            continue;
        const key = polyKey(poly);
        if (seenPolyKeys.has(key))
            continue;
        seenPolyKeys.add(key);
        const metrics = evaluateCandidatePolyline(poly, fDir, tDir, evalObstacles, segIndex, 0, bestScore);
        if (metrics.score < bestScore) {
            bestScore = metrics.score;
            bestPoly = poly;
        }
    }
    const bestCorners = routeCornerHandles(bestPoly);
    if (bestCorners.length > 0) {
        return bestCorners;
    }
    return straightLineBendPoints(from, to, step);
}
export function alignManualBendsToPins(from, bends, to, grid = STANDARD_GRID_UNITS) {
    if (!Array.isArray(bends) || bends.length === 0)
        return [];
    const step = Number.isFinite(grid) && grid > 0 ? grid : STANDARD_GRID_UNITS;
    const tol = Math.max(5, step * 0.6);
    const adjusted = bends.map((pt) => ({ x: pt.x, y: pt.y }));
    const first = adjusted[0];
    const prevFirstX = first.x;
    const prevFirstY = first.y;
    if (Math.abs(first.x - from.x) <= tol && Math.abs(first.y - from.y) > 8) {
        first.x = from.x;
        if (adjusted.length >= 2 &&
            Math.abs(adjusted[1].x - prevFirstX) <= COORD_EPS &&
            !(adjusted.length === 2 && Math.abs(adjusted[1].x - to.x) <= COORD_EPS)) {
            adjusted[1].x = from.x;
        }
    }
    else if (Math.abs(first.y - from.y) <= tol && Math.abs(first.x - from.x) > 8) {
        first.y = from.y;
        if (adjusted.length >= 2 &&
            Math.abs(adjusted[1].y - prevFirstY) <= COORD_EPS &&
            !(adjusted.length === 2 && Math.abs(adjusted[1].y - to.y) <= COORD_EPS)) {
            adjusted[1].y = from.y;
        }
    }
    const last = adjusted[adjusted.length - 1];
    const prevLastX = last.x;
    const prevLastY = last.y;
    if (Math.abs(last.x - to.x) <= tol && Math.abs(last.y - to.y) > 8) {
        last.x = to.x;
        if (adjusted.length >= 2 &&
            Math.abs(adjusted[adjusted.length - 2].x - prevLastX) <= COORD_EPS &&
            !(adjusted.length === 2 && Math.abs(adjusted[0].x - from.x) <= COORD_EPS)) {
            adjusted[adjusted.length - 2].x = to.x;
        }
    }
    else if (Math.abs(last.y - to.y) <= tol && Math.abs(last.x - to.x) > 8) {
        last.y = to.y;
        if (adjusted.length >= 2 &&
            Math.abs(adjusted[adjusted.length - 2].y - prevLastY) <= COORD_EPS &&
            !(adjusted.length === 2 && Math.abs(adjusted[0].y - from.y) <= COORD_EPS)) {
            adjusted[adjusted.length - 2].y = to.y;
        }
    }
    return adjusted;
}
export function routeLiveWirePreview(from, pendingBends, cursor, grid = STANDARD_GRID_UNITS, snappedTargetPin, fromDir, toDir, context) {
    const step = Number.isFinite(grid) && grid > 0 ? grid : STANDARD_GRID_UNITS;
    const safeBends = Array.isArray(pendingBends) ? pendingBends : [];
    if (snappedTargetPin) {
        if (safeBends.length === 0) {
            const bends = routeWireWithPinDirections(from, snappedTargetPin, fromDir, toDir, step, context);
            return orthogonalRoutePoints(from, bends, snappedTargetPin);
        }
        const aligned = alignManualBendsToPins(from, safeBends, snappedTargetPin, step);
        return orthogonalRoutePoints(from, aligned, snappedTargetPin);
    }
    const anchor = safeBends.length > 0 ? safeBends[safeBends.length - 1] : from;
    const prefixPoints = safeBends.length > 0
        ? orthogonalRoutePoints(from, safeBends.slice(0, -1), anchor)
        : [{ x: from.x, y: from.y }];
    let tx = snapToGrid(cursor.x, step);
    let ty = snapToGrid(cursor.y, step);
    const alignTol = Math.max(6, step * 0.65);
    const rawDx = Math.abs(cursor.x - anchor.x);
    const rawDy = Math.abs(cursor.y - anchor.y);
    if (rawDx <= 2 && rawDy <= 2) {
        tx = anchor.x;
        ty = anchor.y;
    }
    else {
        if ((rawDy <= alignTol && (rawDx > alignTol || rawDy <= rawDx)) || (Math.abs(ty - anchor.y) < 5 && rawDx > alignTol)) {
            ty = anchor.y;
        }
        if ((rawDx <= alignTol && (rawDy > alignTol || rawDx < rawDy)) || (Math.abs(tx - anchor.x) < 5 && rawDy > alignTol)) {
            tx = anchor.x;
        }
    }
    if (safeBends.length === 0 &&
        context &&
        ((context.obstacles && context.obstacles.length > 0) || (context.existingWires && context.existingWires.length > 0)) &&
        Math.hypot(tx - from.x, ty - from.y) > 6) {
        const bends = routeWireWithPinDirections(from, { x: tx, y: ty }, fromDir, null, step, context);
        return orthogonalRoutePoints(from, bends, { x: tx, y: ty });
    }
    if (Math.abs(tx - anchor.x) <= COORD_EPS || Math.abs(ty - anchor.y) <= COORD_EPS) {
        return simplifyOrthogonalPolyline([...prefixPoints, { x: tx, y: ty }]);
    }
    const fDir = safeBends.length === 0 ? normalizePinExitDirection(fromDir) : null;
    let horizontalFirst;
    if (fDir && fDir.dx !== 0 && (tx - anchor.x) * fDir.dx > 0) {
        horizontalFirst = true;
    }
    else if (fDir && fDir.dy !== 0 && (ty - anchor.y) * fDir.dy > 0) {
        horizontalFirst = false;
    }
    else if (fDir && fDir.dx !== 0 && (tx - anchor.x) * fDir.dx < 0) {
        horizontalFirst = false;
    }
    else if (fDir && fDir.dy !== 0 && (ty - anchor.y) * fDir.dy < 0) {
        horizontalFirst = true;
    }
    else {
        horizontalFirst = Math.abs(tx - anchor.x) >= Math.abs(ty - anchor.y);
    }
    const corner = horizontalFirst ? { x: tx, y: anchor.y } : { x: anchor.x, y: ty };
    return simplifyOrthogonalPolyline([...prefixPoints, corner, { x: tx, y: ty }]);
}
function pointListsMatchWithin(a, b, tolerance) {
    if (a.length !== b.length)
        return false;
    for (let index = 0; index < a.length; index += 1) {
        if (Math.abs(a[index].x - b[index].x) > tolerance ||
            Math.abs(a[index].y - b[index].y) > tolerance) {
            return false;
        }
    }
    return true;
}
export function isAutoDefaultBendPoints(bendPoints, from, to, grid = DEFAULT_GRID, fromDir, toDir) {
    if (!bendPoints || bendPoints.length === 0)
        return true;
    const actualCorners = routeCornerHandles(orthogonalRoutePoints(from, bendPoints, to));
    const defaults = defaultWireBendPoints(from, to, grid);
    if (pointListsMatchWithin(bendPoints, defaults, POINT_MATCH_EPS))
        return true;
    const defaultCorners = routeCornerHandles(orthogonalRoutePoints(from, defaults, to));
    if (defaultCorners.length > 0 && pointListsMatchWithin(bendPoints, defaultCorners, POINT_MATCH_EPS)) {
        return true;
    }
    const hasPinDirs = Boolean(normalizePinExitDirection(fromDir) || normalizePinExitDirection(toDir));
    if (!hasPinDirs && actualCorners.length === 0 && defaultCorners.length === 0) {
        return true;
    }
    if (hasPinDirs) {
        const directed = routeWireWithPinDirections(from, to, fromDir, toDir, grid);
        if (pointListsMatchWithin(bendPoints, directed, POINT_MATCH_EPS))
            return true;
        const directedCorners = routeCornerHandles(orthogonalRoutePoints(from, directed, to));
        if (directedCorners.length > 0 && pointListsMatchWithin(bendPoints, directedCorners, POINT_MATCH_EPS)) {
            return true;
        }
        if (actualCorners.length === 0 && directedCorners.length === 0) {
            return true;
        }
    }
    return false;
}
class EndpointUnionFind {
    constructor() {
        this.parent = new Map();
    }
    find(key) {
        let current = this.parent.get(key);
        if (current === undefined) {
            this.parent.set(key, key);
            return key;
        }
        if (current === key)
            return key;
        const root = this.find(current);
        this.parent.set(key, root);
        return root;
    }
    union(a, b) {
        const rootA = this.find(a);
        const rootB = this.find(b);
        if (rootA !== rootB)
            this.parent.set(rootB, rootA);
    }
}
export function computeWireNetIds(circuit) {
    const uf = new EndpointUnionFind();
    const netNameAnchors = new Map();
    for (const wire of circuit.wires) {
        const fromKey = `${wire.from.componentId}:${wire.from.pinId}`;
        const toKey = `${wire.to.componentId}:${wire.to.pinId}`;
        uf.union(fromKey, toKey);
        if (wire.mode !== "air" && typeof wire.netName === "string") {
            const normalizedNetName = wire.netName.trim().toUpperCase();
            if (normalizedNetName) {
                const anchor = netNameAnchors.get(normalizedNetName);
                if (anchor !== undefined) {
                    uf.union(anchor, fromKey);
                }
                else {
                    netNameAnchors.set(normalizedNetName, fromKey);
                }
            }
        }
    }
    const rootToNetId = new Map();
    const wireNetIds = new Map();
    for (const wire of circuit.wires) {
        const fromKey = `${wire.from.componentId}:${wire.from.pinId}`;
        const root = uf.find(fromKey);
        let netId = rootToNetId.get(root);
        if (!netId) {
            netId = `net_${rootToNetId.size + 1}`;
            rootToNetId.set(root, netId);
        }
        wireNetIds.set(wire.id, netId);
    }
    return wireNetIds;
}
export const SCHEMATIC_NET_WIRE_PALETTE_LIGHT = [
    "#c4161c", // класичний інженерний червоний
    "#1d4ed8", // насичений синій
    "#15803d", // смарагдово-зелений
    "#d97706", // бурштиново-помаранчевий
    "#7e22ce", // фіолетовий
    "#0891b2", // бірюзово-блакитний
    "#be185d", // малиновий
    "#4d7c0f", // оливково-зелений
    "#4338ca", // індиго
    "#c2410c", // теракотовий
    "#0f766e", // темно-бірюзовий
    "#9333ea", // пурпуровий
];
export const SCHEMATIC_NET_WIRE_PALETTE_DARK = [
    "#f87171",
    "#60a5fa",
    "#4ade80",
    "#fbbf24",
    "#c084fc",
    "#22d3ee",
    "#f472b6",
    "#a3e635",
    "#818cf8",
    "#fb923c",
    "#2dd4bf",
    "#e879f9",
];
const GROUND_NET_NAMES = new Set(["GND", "0", "AGND", "DGND", "VSS"]);
const HEX_WIRE_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
function compareLexicographic(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
}
function findPaletteColorIndex(hex) {
    const lower = hex.trim().toLowerCase();
    for (let i = 0; i < SCHEMATIC_NET_WIRE_PALETTE_LIGHT.length; i += 1) {
        if (SCHEMATIC_NET_WIRE_PALETTE_LIGHT[i].toLowerCase() === lower)
            return i;
    }
    for (let i = 0; i < SCHEMATIC_NET_WIRE_PALETTE_DARK.length; i += 1) {
        if (SCHEMATIC_NET_WIRE_PALETTE_DARK[i].toLowerCase() === lower)
            return i;
    }
    return -1;
}
export function adaptWireColorForTheme(hex, isDarkTheme) {
    const trimmed = hex.trim();
    if (!HEX_WIRE_COLOR_RE.test(trimmed))
        return trimmed;
    const idx = findPaletteColorIndex(trimmed);
    if (idx >= 0) {
        return isDarkTheme ? SCHEMATIC_NET_WIRE_PALETTE_DARK[idx] : SCHEMATIC_NET_WIRE_PALETTE_LIGHT[idx];
    }
    const lower = trimmed.toLowerCase();
    if (lower === "#1f2937" || lower === "#94a3b8") {
        return isDarkTheme ? "#94a3b8" : "#1f2937";
    }
    return lower;
}
export function assignDistinctNetWireColors(circuit, wireNetIds, isDarkTheme = false) {
    const netColors = new Map();
    if (!circuit || !Array.isArray(circuit.wires) || circuit.wires.length === 0) {
        return netColors;
    }
    const resolvedNetIds = wireNetIds ?? computeWireNetIds(circuit);
    const componentById = new Map();
    if (Array.isArray(circuit.components)) {
        for (const comp of circuit.components) {
            if (comp)
                componentById.set(comp.id, comp);
        }
    }
    const buckets = new Map();
    for (const wire of circuit.wires) {
        const netId = resolvedNetIds.get(wire.id) ?? wire.id;
        let bucket = buckets.get(netId);
        if (!bucket) {
            bucket = {
                netId,
                isGround: false,
                explicitColor: null,
                minPinKey: "",
            };
            buckets.set(netId, bucket);
        }
        const fromKey = `${wire.from.componentId}:${wire.from.pinId}`;
        const toKey = `${wire.to.componentId}:${wire.to.pinId}`;
        if (!bucket.minPinKey || compareLexicographic(fromKey, bucket.minPinKey) < 0) {
            bucket.minPinKey = fromKey;
        }
        if (!bucket.minPinKey || compareLexicographic(toKey, bucket.minPinKey) < 0) {
            bucket.minPinKey = toKey;
        }
        const fromComp = componentById.get(wire.from.componentId);
        const toComp = componentById.get(wire.to.componentId);
        if (fromComp?.kind === "A_GND" ||
            fromComp?.kind === "CONST0" ||
            toComp?.kind === "A_GND" ||
            toComp?.kind === "CONST0") {
            bucket.isGround = true;
        }
        if (typeof wire.netName === "string") {
            const normalizedName = wire.netName.trim().toUpperCase();
            if (GROUND_NET_NAMES.has(normalizedName)) {
                bucket.isGround = true;
            }
        }
        if (typeof wire.color === "string") {
            const trimmedColor = wire.color.trim();
            if (HEX_WIRE_COLOR_RE.test(trimmedColor)) {
                const adapted = adaptWireColorForTheme(trimmedColor, isDarkTheme);
                if (!bucket.explicitColor) {
                    bucket.explicitColor = adapted;
                }
            }
        }
    }
    const palette = isDarkTheme ? SCHEMATIC_NET_WIRE_PALETTE_DARK : SCHEMATIC_NET_WIRE_PALETTE_LIGHT;
    const groundColor = isDarkTheme ? "#94a3b8" : "#1f2937";
    const usedColors = new Set();
    const signalBuckets = [];
    for (const bucket of buckets.values()) {
        if (bucket.isGround) {
            netColors.set(bucket.netId, groundColor);
            usedColors.add(groundColor.toLowerCase());
        }
        else if (bucket.explicitColor) {
            netColors.set(bucket.netId, bucket.explicitColor);
            usedColors.add(bucket.explicitColor.toLowerCase());
        }
        else {
            signalBuckets.push(bucket);
        }
    }
    signalBuckets.sort((a, b) => compareLexicographic(a.minPinKey, b.minPinKey) || compareLexicographic(a.netId, b.netId));
    let colorIndex = 0;
    let lastAssignedColor = "";
    for (const bucket of signalBuckets) {
        let chosen = "";
        for (let attempt = 0; attempt < palette.length; attempt += 1) {
            const candidate = palette[colorIndex % palette.length];
            colorIndex += 1;
            const lower = candidate.toLowerCase();
            if (!usedColors.has(lower) && lower !== lastAssignedColor) {
                chosen = candidate;
                break;
            }
        }
        if (!chosen) {
            // All palette colors have been used once; start a fresh cycle while avoiding immediate repeat.
            usedColors.clear();
            usedColors.add(groundColor.toLowerCase());
            for (let attempt = 0; attempt < palette.length; attempt += 1) {
                const candidate = palette[colorIndex % palette.length];
                colorIndex += 1;
                if (candidate.toLowerCase() !== lastAssignedColor) {
                    chosen = candidate;
                    break;
                }
            }
            if (!chosen) {
                chosen = palette[colorIndex % palette.length];
                colorIndex += 1;
            }
        }
        netColors.set(bucket.netId, chosen);
        usedColors.add(chosen.toLowerCase());
        lastAssignedColor = chosen.toLowerCase();
    }
    return netColors;
}
export function captureNetWireMembership(circuit) {
    stabilizeCircuitNetWireColors(circuit);
    const membership = new Map();
    if (!circuit || !Array.isArray(circuit.wires) || circuit.wires.length === 0) {
        return membership;
    }
    const wireNetIds = computeWireNetIds(circuit);
    for (const wire of circuit.wires) {
        if (wire.mode === "air")
            continue;
        const netId = wireNetIds.get(wire.id) ?? wire.id;
        let set = membership.get(netId);
        if (!set) {
            set = new Set();
            membership.set(netId, set);
        }
        set.add(wire.id);
    }
    return membership;
}
export function stabilizeCircuitNetWireColors(circuit, previousMembership) {
    if (!circuit || !Array.isArray(circuit.wires) || circuit.wires.length === 0) {
        return;
    }
    const wireNetIds = computeWireNetIds(circuit);
    const componentById = new Map();
    if (Array.isArray(circuit.components)) {
        for (const comp of circuit.components) {
            if (comp)
                componentById.set(comp.id, comp);
        }
    }
    const buckets = new Map();
    for (const wire of circuit.wires) {
        if (wire.mode === "air")
            continue;
        const netId = wireNetIds.get(wire.id) ?? wire.id;
        let bucket = buckets.get(netId);
        if (!bucket) {
            bucket = {
                netId,
                wires: [],
                isGround: false,
                minPinKey: "",
                resolvedColor: null,
            };
            buckets.set(netId, bucket);
        }
        bucket.wires.push(wire);
        const fromKey = `${wire.from.componentId}:${wire.from.pinId}`;
        const toKey = `${wire.to.componentId}:${wire.to.pinId}`;
        if (!bucket.minPinKey || compareLexicographic(fromKey, bucket.minPinKey) < 0) {
            bucket.minPinKey = fromKey;
        }
        if (!bucket.minPinKey || compareLexicographic(toKey, bucket.minPinKey) < 0) {
            bucket.minPinKey = toKey;
        }
        const fromComp = componentById.get(wire.from.componentId);
        const toComp = componentById.get(wire.to.componentId);
        if (fromComp?.kind === "A_GND" ||
            fromComp?.kind === "CONST0" ||
            toComp?.kind === "A_GND" ||
            toComp?.kind === "CONST0") {
            bucket.isGround = true;
        }
        if (typeof wire.netName === "string" && GROUND_NET_NAMES.has(wire.netName.trim().toUpperCase())) {
            bucket.isGround = true;
        }
    }
    // If a deletion split a single previous node into 2+ disconnected sub-nodes,
    // keep the original color on the largest sub-node and assign fresh node colors to the split-off stub(s).
    if (previousMembership && previousMembership.size > 0) {
        for (const oldWireIds of previousMembership.values()) {
            const splitSubBuckets = [];
            for (const bucket of buckets.values()) {
                if (bucket.isGround)
                    continue;
                if (bucket.wires.some((w) => oldWireIds.has(w.id))) {
                    splitSubBuckets.push(bucket);
                }
            }
            if (splitSubBuckets.length >= 2) {
                splitSubBuckets.sort((a, b) => b.wires.length - a.wires.length ||
                    compareLexicographic(a.minPinKey, b.minPinKey) ||
                    compareLexicographic(a.netId, b.netId));
                for (let i = 1; i < splitSubBuckets.length; i += 1) {
                    for (const w of splitSubBuckets[i].wires) {
                        w.color = undefined;
                    }
                }
            }
        }
    }
    const usedCanonicalColors = new Set();
    const uncoloredBuckets = [];
    for (const bucket of buckets.values()) {
        if (bucket.isGround) {
            for (const w of bucket.wires) {
                w.color = undefined;
            }
            continue;
        }
        const colorCounts = new Map();
        for (const w of bucket.wires) {
            if (typeof w.color !== "string")
                continue;
            const trimmed = w.color.trim();
            if (!HEX_WIRE_COLOR_RE.test(trimmed))
                continue;
            const canonical = adaptWireColorForTheme(trimmed, false);
            colorCounts.set(canonical, (colorCounts.get(canonical) ?? 0) + 1);
        }
        if (colorCounts.size > 0) {
            let bestColor = "";
            let bestCount = -1;
            for (const [col, count] of colorCounts.entries()) {
                if (count > bestCount) {
                    bestCount = count;
                    bestColor = col;
                }
            }
            bucket.resolvedColor = bestColor;
            usedCanonicalColors.add(bestColor.toLowerCase());
            for (const w of bucket.wires) {
                w.color = bestColor;
            }
        }
        else {
            uncoloredBuckets.push(bucket);
        }
    }
    if (uncoloredBuckets.length === 0)
        return;
    uncoloredBuckets.sort((a, b) => compareLexicographic(a.minPinKey, b.minPinKey) || compareLexicographic(a.netId, b.netId));
    const palette = SCHEMATIC_NET_WIRE_PALETTE_LIGHT;
    let fallbackCycleIdx = 0;
    for (const bucket of uncoloredBuckets) {
        let chosen = "";
        for (let i = 0; i < palette.length; i += 1) {
            const candidate = palette[i];
            if (!usedCanonicalColors.has(candidate.toLowerCase())) {
                chosen = candidate;
                break;
            }
        }
        if (!chosen) {
            usedCanonicalColors.clear();
            chosen = palette[fallbackCycleIdx % palette.length];
            fallbackCycleIdx += 1;
        }
        bucket.resolvedColor = chosen;
        usedCanonicalColors.add(chosen.toLowerCase());
        for (const w of bucket.wires) {
            w.color = chosen;
        }
    }
}
export function simplifyOrthogonalPolyline(points) {
    if (!Array.isArray(points) || points.length === 0)
        return [];
    const out = [];
    for (const raw of points) {
        let c = { x: raw.x, y: raw.y };
        if (out.length > 0) {
            const top = out[out.length - 1];
            if (Math.abs(c.x - top.x) <= COORD_EPS && Math.abs(c.y - top.y) <= COORD_EPS) {
                continue;
            }
        }
        let skipPush = false;
        while (out.length >= 2) {
            const a = out[out.length - 2];
            const b = out[out.length - 1];
            const sameHorizontal = Math.abs(a.y - b.y) <= COORD_EPS && Math.abs(b.y - c.y) <= COORD_EPS;
            const sameVertical = Math.abs(a.x - b.x) <= COORD_EPS && Math.abs(b.x - c.x) <= COORD_EPS;
            if (!sameHorizontal && !sameVertical) {
                break;
            }
            out.pop();
            if (Math.abs(a.x - c.x) <= COORD_EPS && Math.abs(a.y - c.y) <= COORD_EPS) {
                skipPush = true;
                break;
            }
            if (sameHorizontal && a.y !== c.y) {
                c = { x: c.x, y: a.y };
            }
            else if (sameVertical && a.x !== c.x) {
                c = { x: a.x, y: c.y };
            }
        }
        if (!skipPush) {
            out.push(c);
        }
    }
    return out;
}
function extractWireSegments(wireId, netId, points) {
    const segments = [];
    for (let index = 1; index < points.length; index += 1) {
        const a = points[index - 1];
        const b = points[index];
        const dx = Math.abs(b.x - a.x);
        const dy = Math.abs(b.y - a.y);
        if (dx <= COORD_EPS && dy <= COORD_EPS)
            continue;
        if (dy <= COORD_EPS) {
            segments.push({
                wireId,
                netId,
                x1: a.x,
                y1: a.y,
                x2: b.x,
                y2: b.y,
                orientation: "h",
            });
        }
        else if (dx <= COORD_EPS) {
            segments.push({
                wireId,
                netId,
                x1: a.x,
                y1: a.y,
                x2: b.x,
                y2: b.y,
                orientation: "v",
            });
        }
    }
    return segments;
}
function addPointDedup(list, point, tolerance) {
    for (const existing of list) {
        if (Math.hypot(existing.x - point.x, existing.y - point.y) <= tolerance)
            return;
    }
    list.push(point);
}
function addJunctionDedup(list, dot, tolerance) {
    for (const existing of list) {
        if (existing.netId === dot.netId &&
            Math.hypot(existing.x - dot.x, existing.y - dot.y) <= tolerance) {
            return;
        }
    }
    list.push(dot);
}
function directionsFromSegmentAtPoint(segment, point, tolerance) {
    const dirs = [];
    if (segment.orientation === "h") {
        if (Math.abs(point.y - segment.y1) > tolerance)
            return dirs;
        const minX = Math.min(segment.x1, segment.x2);
        const maxX = Math.max(segment.x1, segment.x2);
        if (point.x >= minX - tolerance && point.x <= maxX + tolerance) {
            if (maxX - point.x > tolerance)
                dirs.push("E");
            if (point.x - minX > tolerance)
                dirs.push("W");
        }
    }
    else {
        if (Math.abs(point.x - segment.x1) > tolerance)
            return dirs;
        const minY = Math.min(segment.y1, segment.y2);
        const maxY = Math.max(segment.y1, segment.y2);
        if (point.y >= minY - tolerance && point.y <= maxY + tolerance) {
            if (maxY - point.y > tolerance)
                dirs.push("S");
            if (point.y - minY > tolerance)
                dirs.push("N");
        }
    }
    return dirs;
}
export function findNearestWireSegmentHit(point, wires, maxDistance = 12, grid = DEFAULT_GRID) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Array.isArray(wires)) {
        return null;
    }
    const threshold = Number.isFinite(maxDistance) && maxDistance >= 0 ? maxDistance : 12;
    let bestHit = null;
    let bestInterior = false;
    for (const wire of wires) {
        if (!wire || !Array.isArray(wire.points) || wire.points.length < 2)
            continue;
        const simplified = simplifyOrthogonalPolyline(wire.points);
        const segments = extractWireSegments(wire.id, wire.netId, simplified);
        for (const seg of segments) {
            if (seg.orientation === "h") {
                const minX = Math.min(seg.x1, seg.x2);
                const maxX = Math.max(seg.x1, seg.x2);
                const segY = seg.y1;
                const clampedX = clampValue(point.x, minX, maxX);
                const dx = point.x - clampedX;
                const dy = point.y - segY;
                const distance = Math.hypot(dx, dy);
                if (distance > threshold)
                    continue;
                const isInterior = point.x >= minX - COORD_EPS && point.x <= maxX + COORD_EPS;
                const isBetter = bestHit === null ||
                    distance < bestHit.distance - COORD_EPS ||
                    (Math.abs(distance - bestHit.distance) <= COORD_EPS && isInterior && !bestInterior);
                if (isBetter) {
                    const projX = clampValue(snapToGrid(clampedX, grid), minX, maxX);
                    bestHit = {
                        wireId: wire.id,
                        netId: wire.netId,
                        point: { x: projX, y: segY },
                        orientation: "h",
                        distance,
                    };
                    bestInterior = isInterior;
                }
            }
            else {
                const minY = Math.min(seg.y1, seg.y2);
                const maxY = Math.max(seg.y1, seg.y2);
                const segX = seg.x1;
                const clampedY = clampValue(point.y, minY, maxY);
                const dx = point.x - segX;
                const dy = point.y - clampedY;
                const distance = Math.hypot(dx, dy);
                if (distance > threshold)
                    continue;
                const isInterior = point.y >= minY - COORD_EPS && point.y <= maxY + COORD_EPS;
                const isBetter = bestHit === null ||
                    distance < bestHit.distance - COORD_EPS ||
                    (Math.abs(distance - bestHit.distance) <= COORD_EPS && isInterior && !bestInterior);
                if (isBetter) {
                    const projY = clampValue(snapToGrid(clampedY, grid), minY, maxY);
                    bestHit = {
                        wireId: wire.id,
                        netId: wire.netId,
                        point: { x: segX, y: projY },
                        orientation: "v",
                        distance,
                    };
                    bestInterior = isInterior;
                }
            }
        }
    }
    return bestHit;
}
export function detectWireCrossingsAndJunctions(wires) {
    const crossingsByWire = new Map();
    const junctions = [];
    const simplifiedWires = wires.map((wire) => {
        const points = simplifyOrthogonalPolyline(wire.points);
        const segments = extractWireSegments(wire.id, wire.netId, points);
        return { id: wire.id, netId: wire.netId, points, segments };
    });
    const horizontalSegments = [];
    const verticalSegments = [];
    const segmentsByNet = new Map();
    for (const wire of simplifiedWires) {
        let netSegments = segmentsByNet.get(wire.netId);
        if (!netSegments) {
            netSegments = [];
            segmentsByNet.set(wire.netId, netSegments);
        }
        for (const segment of wire.segments) {
            netSegments.push(segment);
            if (segment.orientation === "h")
                horizontalSegments.push(segment);
            else
                verticalSegments.push(segment);
        }
    }
    // 1. Crossings (different nets) and same-net crossing junctions (c) using 64px X-buckets.
    const vertBuckets = new Map();
    for (const v of verticalSegments) {
        const bk = Math.floor(v.x1 / SEG_BUCKET_SIZE);
        let list = vertBuckets.get(bk);
        if (!list) {
            list = [];
            vertBuckets.set(bk, list);
        }
        list.push(v);
    }
    for (const h of horizontalSegments) {
        const hMinX = Math.min(h.x1, h.x2);
        const hMaxX = Math.max(h.x1, h.x2);
        if (hMaxX - hMinX <= CROSSING_ENDPOINT_MARGIN * 2)
            continue;
        const hy = h.y1;
        const b0 = Math.floor((hMinX + CROSSING_ENDPOINT_MARGIN) / SEG_BUCKET_SIZE);
        const b1 = Math.floor((hMaxX - CROSSING_ENDPOINT_MARGIN) / SEG_BUCKET_SIZE);
        for (const bucket of segmentBucketsInRange(vertBuckets, b0, b1)) {
            for (const v of bucket) {
                const vx = v.x1;
                const vMinY = Math.min(v.y1, v.y2);
                const vMaxY = Math.max(v.y1, v.y2);
                if (vx > hMinX + CROSSING_ENDPOINT_MARGIN &&
                    vx < hMaxX - CROSSING_ENDPOINT_MARGIN &&
                    hy > vMinY + CROSSING_ENDPOINT_MARGIN &&
                    hy < vMaxY - CROSSING_ENDPOINT_MARGIN) {
                    if (h.netId !== v.netId) {
                        let list = crossingsByWire.get(h.wireId);
                        if (!list) {
                            list = [];
                            crossingsByWire.set(h.wireId, list);
                        }
                        addPointDedup(list, { x: vx, y: hy }, POINT_MATCH_EPS);
                    }
                    else {
                        addJunctionDedup(junctions, { x: vx, y: hy, netId: h.netId }, JUNCTION_DEDUP_EPS);
                    }
                }
            }
        }
    }
    // 2. Junction (a): >= 3 routed wire endpoints of the same net meeting at the same point.
    const endpointClustersByNet = new Map();
    for (const wire of simplifiedWires) {
        if (wire.points.length < 2)
            continue;
        let clusters = endpointClustersByNet.get(wire.netId);
        if (!clusters) {
            clusters = [];
            endpointClustersByNet.set(wire.netId, clusters);
        }
        const endpoints = [wire.points[0], wire.points[wire.points.length - 1]];
        for (const endpoint of endpoints) {
            const match = clusters.find((cluster) => Math.hypot(cluster.x - endpoint.x, cluster.y - endpoint.y) <= JUNCTION_DEDUP_EPS);
            if (match)
                match.count += 1;
            else
                clusters.push({ x: endpoint.x, y: endpoint.y, count: 1 });
        }
    }
    for (const [netId, clusters] of endpointClustersByNet) {
        for (const cluster of clusters) {
            if (cluster.count >= 3) {
                addJunctionDedup(junctions, { x: cluster.x, y: cluster.y, netId }, JUNCTION_DEDUP_EPS);
            }
        }
    }
    // 3. Junction (b): T-junctions where an endpoint or corner of one wire lies strictly
    //    on the interior of a segment of another wire of the SAME net, OR shared-vertex
    //    branch points touched by >= 2 wires of the same net with >= 3 outgoing directions.
    const vertexClustersByNet = new Map();
    for (const wire of simplifiedWires) {
        const netSegments = segmentsByNet.get(wire.netId) ?? [];
        let vertexClusters = vertexClustersByNet.get(wire.netId);
        if (!vertexClusters) {
            vertexClusters = [];
            vertexClustersByNet.set(wire.netId, vertexClusters);
        }
        for (const vertex of wire.points) {
            const existing = vertexClusters.find((cluster) => Math.hypot(cluster.x - vertex.x, cluster.y - vertex.y) <= POINT_MATCH_EPS);
            if (existing)
                existing.wireIds.add(wire.id);
            else
                vertexClusters.push({ x: vertex.x, y: vertex.y, wireIds: new Set([wire.id]) });
            for (const seg of netSegments) {
                if (seg.wireId === wire.id)
                    continue;
                if (seg.orientation === "h") {
                    const minX = Math.min(seg.x1, seg.x2);
                    const maxX = Math.max(seg.x1, seg.x2);
                    if (Math.abs(vertex.y - seg.y1) <= POINT_MATCH_EPS &&
                        vertex.x > minX + T_JUNCTION_MARGIN &&
                        vertex.x < maxX - T_JUNCTION_MARGIN) {
                        addJunctionDedup(junctions, { x: vertex.x, y: seg.y1, netId: wire.netId }, JUNCTION_DEDUP_EPS);
                    }
                }
                else {
                    const minY = Math.min(seg.y1, seg.y2);
                    const maxY = Math.max(seg.y1, seg.y2);
                    if (Math.abs(vertex.x - seg.x1) <= POINT_MATCH_EPS &&
                        vertex.y > minY + T_JUNCTION_MARGIN &&
                        vertex.y < maxY - T_JUNCTION_MARGIN) {
                        addJunctionDedup(junctions, { x: seg.x1, y: vertex.y, netId: wire.netId }, JUNCTION_DEDUP_EPS);
                    }
                }
            }
        }
    }
    for (const [netId, clusters] of vertexClustersByNet) {
        const netSegments = segmentsByNet.get(netId) ?? [];
        for (const cluster of clusters) {
            if (cluster.wireIds.size < 2)
                continue;
            const directions = new Set();
            for (const seg of netSegments) {
                for (const dir of directionsFromSegmentAtPoint(seg, cluster, POINT_MATCH_EPS)) {
                    directions.add(dir);
                }
            }
            if (directions.size >= 3) {
                addJunctionDedup(junctions, { x: cluster.x, y: cluster.y, netId }, JUNCTION_DEDUP_EPS);
            }
        }
    }
    return { crossingsByWire, junctions };
}
function formatCoord(value) {
    const rounded = Number(value.toFixed(3));
    return Object.is(rounded, -0) ? 0 : rounded;
}
export function buildOrthogonalPathWithHops(points, hops, hopRadius = 5) {
    if (!points.length)
        return "";
    if (!hops.length || !Number.isFinite(hopRadius) || hopRadius <= 0) {
        return orthogonalPathFromPoints(points);
    }
    const simplified = simplifyOrthogonalPolyline(points);
    if (!simplified.length)
        return "";
    const r = hopRadius;
    let path = `M ${formatCoord(simplified[0].x)} ${formatCoord(simplified[0].y)}`;
    for (let index = 1; index < simplified.length; index += 1) {
        const prev = simplified[index - 1];
        const curr = simplified[index];
        const isHorizontal = Math.abs(curr.y - prev.y) <= COORD_EPS && Math.abs(curr.x - prev.x) > COORD_EPS;
        const isVertical = Math.abs(curr.x - prev.x) <= COORD_EPS && Math.abs(curr.y - prev.y) > COORD_EPS;
        if (isVertical) {
            path += ` V ${formatCoord(curr.y)}`;
            continue;
        }
        if (!isHorizontal) {
            path += ` L ${formatCoord(curr.x)} ${formatCoord(curr.y)}`;
            continue;
        }
        const y = prev.y;
        const minX = Math.min(prev.x, curr.x);
        const maxX = Math.max(prev.x, curr.x);
        const dir = curr.x > prev.x ? 1 : -1;
        const sweep = dir > 0 ? 1 : 0;
        const matchingHops = hops
            .filter((hop) => Math.abs(hop.y - y) <= 1.5 &&
            hop.x > minX + 1 &&
            hop.x < maxX - 1)
            .sort((a, b) => (a.x - b.x) * dir);
        if (!matchingHops.length) {
            path += ` H ${formatCoord(curr.x)}`;
            continue;
        }
        let cursorX = prev.x;
        for (const hop of matchingHops) {
            const startX = hop.x - dir * r;
            const endX = hop.x + dir * r;
            const startMargin = cursorX === prev.x ? 0.5 : 0;
            const fits = dir > 0
                ? startX >= cursorX + startMargin && endX <= curr.x - 0.5
                : startX <= cursorX - startMargin && endX >= curr.x + 0.5;
            if (!fits)
                continue;
            if (Math.abs(startX - cursorX) > COORD_EPS) {
                path += ` H ${formatCoord(startX)}`;
            }
            path += ` A ${formatCoord(r)} ${formatCoord(r)} 0 0 ${sweep} ${formatCoord(endX)} ${formatCoord(y)}`;
            cursorX = endX;
        }
        if (Math.abs(curr.x - cursorX) > COORD_EPS) {
            path += ` H ${formatCoord(curr.x)}`;
        }
    }
    return path;
}
const SI_PREFIXES = [
    // Multi-character prefix MUST come before single-character "м".
    ["мк", 1e-6],
    ["f", 1e-15],
    ["p", 1e-12],
    ["п", 1e-12],
    ["n", 1e-9],
    ["н", 1e-9],
    ["u", 1e-6],
    ["µ", 1e-6],
    ["μ", 1e-6],
    ["m", 1e-3],
    ["м", 1e-3],
    ["k", 1e3],
    ["K", 1e3],
    ["к", 1e3],
    ["M", 1e6],
    ["М", 1e6],
    ["G", 1e9],
    ["Г", 1e9],
    ["T", 1e12],
    ["Т", 1e12],
];
// Units accepted directly without an SI prefix.
const STANDALONE_UNITS = new Set([
    "Ω", "Ω", "Ohm", "ohm", "OHM", "Ом", "ом",
    "V", "v", "В", "в",
    "A", "А",
    "F", "Ф",
    "H", "Гн",
    "Hz", "hz", "Гц", "гц",
    "W", "Вт",
    "%",
    "°C", "°С", "C", "С",
    "мТл", "mT",
    "кПа", "kPa",
    "Н", "N",
    "s", "с",
]);
// Units that may follow an SI prefix (excludes %, already-prefixed mT/kPa, and temperature °C/C).
const PREFIXABLE_UNITS = new Set([
    "Ω", "Ω", "Ohm", "ohm", "OHM", "Ом", "ом",
    "V", "v", "В", "в",
    "A", "А",
    "F", "Ф",
    "H", "Гн",
    "Hz", "hz", "Гц", "гц",
    "W", "Вт",
    "Н", "N",
    "s", "с",
]);
function formatBound(value, unit) {
    if (unit === "%" && Math.abs(value) <= 1) {
        return `${Number((value * 100).toPrecision(6))}%`;
    }
    const abs = Math.abs(value);
    const suffix = unit ? unit : "";
    if (value === 0)
        return `0${suffix}`;
    const scales = [
        [1e12, "T"],
        [1e9, "G"],
        [1e6, "M"],
        [1e3, "k"],
        [1, ""],
        [1e-3, "m"],
        [1e-6, "µ"],
        [1e-9, "n"],
        [1e-12, "p"],
        [1e-15, "f"],
    ];
    const [scale, prefix] = scales.find(([threshold]) => abs >= threshold) ?? [1, ""];
    const scaled = Number((value / scale).toPrecision(6));
    return `${scaled}${prefix}${suffix}`;
}
function resolveSuffix(suffix, expectedUnit) {
    if (!suffix)
        return { multiplier: 1, unitToken: "" };
    const kelvinExpected = expectedUnit === "K" || expectedUnit === "К";
    if (suffix === "K" || suffix === "К") {
        if (kelvinExpected)
            return { multiplier: 1, unitToken: suffix };
        return { multiplier: 1e3, unitToken: "" };
    }
    if (expectedUnit && suffix === expectedUnit) {
        return { multiplier: 1, unitToken: suffix };
    }
    if (STANDALONE_UNITS.has(suffix)) {
        return { multiplier: 1, unitToken: suffix };
    }
    for (const [prefix, multiplier] of SI_PREFIXES) {
        if (!suffix.startsWith(prefix))
            continue;
        const remainder = suffix.slice(prefix.length).trim();
        if (remainder === "") {
            return { multiplier, unitToken: "" };
        }
        if (PREFIXABLE_UNITS.has(remainder)) {
            return { multiplier, unitToken: remainder };
        }
        if (kelvinExpected && (remainder === "K" || remainder === "К")) {
            return { multiplier, unitToken: remainder };
        }
    }
    return null;
}
export function parseEngineeringValue(input, options) {
    if (typeof input !== "string") {
        return { value: null, error: "Введіть коректне числове значення" };
    }
    const normalized = input.trim().replace(/\u2212/g, "-");
    if (!normalized) {
        return { value: null, error: "Введіть числове значення" };
    }
    const match = /^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/.exec(normalized);
    if (!match) {
        return { value: null, error: "Введіть коректне числове значення" };
    }
    const numericLiteral = match[1].replace(",", ".");
    const baseNumber = Number(numericLiteral);
    if (!Number.isFinite(baseNumber)) {
        return { value: null, error: "Введіть коректне числове значення" };
    }
    const suffix = match[2].trim();
    const resolved = resolveSuffix(suffix, options?.unit);
    if (!resolved) {
        return { value: null, error: "Невідомий множник або одиниця вимірювання" };
    }
    let value = baseNumber * resolved.multiplier;
    if (resolved.unitToken === "%") {
        const normalizeFraction = (options?.unit === "%" && (options.max === undefined || options.max <= 1)) ||
            (options?.max !== undefined && options.max <= 1);
        if (normalizeFraction) {
            value /= 100;
        }
    }
    if (!Number.isFinite(value)) {
        return { value: null, error: "Значення виходить за допустимі числові межі" };
    }
    value = value === 0 ? 0 : Number(value.toPrecision(12));
    const isResistanceUnit = options?.unit === "Ω" || options?.unit === "Ohm" || options?.unit === "Ом";
    if (options?.allowNegative === false && value < 0) {
        return {
            value: null,
            error: isResistanceUnit
                ? "Опір має бути більшим за 0"
                : "Значення не може бути від’ємним",
        };
    }
    if (options?.allowZero === false && value === 0) {
        return {
            value: null,
            error: isResistanceUnit
                ? "Опір має бути більшим за 0"
                : "Значення має бути відмінним від 0",
        };
    }
    const hasMin = options?.min !== undefined && Number.isFinite(options.min);
    const hasMax = options?.max !== undefined && Number.isFinite(options.max);
    if (hasMin && value < options.min) {
        if (isResistanceUnit && options.min > 0 && value <= 0) {
            return { value: null, error: "Опір має бути більшим за 0" };
        }
        if (hasMax) {
            return {
                value: null,
                error: `Значення має бути в межах від ${formatBound(options.min, options?.unit)} до ${formatBound(options.max, options?.unit)}`,
            };
        }
        return {
            value: null,
            error: `Значення має бути не меншим за ${formatBound(options.min, options?.unit)}`,
        };
    }
    if (hasMax && value > options.max) {
        if (hasMin) {
            return {
                value: null,
                error: `Значення має бути в межах від ${formatBound(options.min, options?.unit)} до ${formatBound(options.max, options?.unit)}`,
            };
        }
        return {
            value: null,
            error: `Значення має бути не більшим за ${formatBound(options.max, options?.unit)}`,
        };
    }
    return { value, error: null };
}
