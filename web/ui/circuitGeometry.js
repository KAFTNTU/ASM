export const STANDARD_GRID_UNITS = 10;
const DEFAULT_GRID = 20;
const COORD_EPS = 1e-6;
const STRAIGHT_ALIGN_EPS = 1.5;
const CROSSING_ENDPOINT_MARGIN = 3;
const T_JUNCTION_MARGIN = 1;
const POINT_MATCH_EPS = 1;
const JUNCTION_DEDUP_EPS = 2;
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
    return points.filter((point, index) => index === 0 ||
        point.x !== points[index - 1].x ||
        point.y !== points[index - 1].y);
}
export function orthogonalPathFromPoints(points) {
    if (!points.length)
        return "";
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let index = 1; index < points.length; index += 1) {
        const previous = points[index - 1];
        const point = points[index];
        if (point.y === previous.y)
            path += ` H ${point.x}`;
        else if (point.x === previous.x)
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
        const turns = (previous.x === point.x && next.y === point.y) ||
            (previous.y === point.y && next.x === point.x);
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
export function routeWireWithPinDirections(from, to, fromDir, toDir, grid = DEFAULT_GRID) {
    const step = Number.isFinite(grid) && grid > 0 ? grid : DEFAULT_GRID;
    const stub = Math.max(snapToGrid(step, step) || 20, 20);
    const fDir = normalizePinExitDirection(fromDir);
    const tDir = normalizePinExitDirection(toDir);
    if (!fDir && !tDir) {
        return defaultWireBendPoints(from, to, step);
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
            return [
                { x: from.x, y: midY },
                { x: to.x, y: midY },
            ];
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
            return [
                { x: midX, y: from.y },
                { x: midX, y: to.y },
            ];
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
    if (corners.length > 0) {
        return corners;
    }
    return straightLineBendPoints(from, to, step);
}
export function routeLiveWirePreview(from, pendingBends, cursor, grid = STANDARD_GRID_UNITS, snappedTargetPin, fromDir, toDir) {
    const step = Number.isFinite(grid) && grid > 0 ? grid : STANDARD_GRID_UNITS;
    const safeBends = Array.isArray(pendingBends) ? pendingBends : [];
    if (snappedTargetPin) {
        if (safeBends.length === 0) {
            const bends = routeWireWithPinDirections(from, snappedTargetPin, fromDir, toDir, step);
            return simplifyOrthogonalPolyline(orthogonalRoutePoints(from, bends, snappedTargetPin));
        }
        return simplifyOrthogonalPolyline(orthogonalRoutePoints(from, safeBends, snappedTargetPin));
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
        if (rawDy <= alignTol && (rawDx > alignTol || rawDy <= rawDx)) {
            ty = anchor.y;
        }
        if (rawDx <= alignTol && (rawDy > alignTol || rawDx < rawDy)) {
            tx = anchor.x;
        }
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
    const defaults = defaultWireBendPoints(from, to, grid);
    if (pointListsMatchWithin(bendPoints, defaults, POINT_MATCH_EPS))
        return true;
    const defaultCorners = routeCornerHandles(orthogonalRoutePoints(from, defaults, to));
    if (defaultCorners.length > 0 && pointListsMatchWithin(bendPoints, defaultCorners, POINT_MATCH_EPS)) {
        return true;
    }
    if (normalizePinExitDirection(fromDir) || normalizePinExitDirection(toDir)) {
        const directed = routeWireWithPinDirections(from, to, fromDir, toDir, grid);
        if (pointListsMatchWithin(bendPoints, directed, POINT_MATCH_EPS))
            return true;
        const directedCorners = routeCornerHandles(orthogonalRoutePoints(from, directed, to));
        if (directedCorners.length > 0 && pointListsMatchWithin(bendPoints, directedCorners, POINT_MATCH_EPS)) {
            return true;
        }
        if (directedCorners.length === 0 &&
            directed.length > 0 &&
            bendPoints.length === 1 &&
            pointListsMatchWithin(bendPoints, [directed[0]], POINT_MATCH_EPS)) {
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
        if (!bucket.explicitColor && typeof wire.color === "string") {
            const trimmedColor = wire.color.trim();
            if (HEX_WIRE_COLOR_RE.test(trimmedColor)) {
                bucket.explicitColor = trimmedColor.toLowerCase();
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
function simplifyOrthogonalPolyline(points) {
    const deduped = [];
    for (const point of points) {
        const prev = deduped[deduped.length - 1];
        if (!prev || Math.abs(point.x - prev.x) > COORD_EPS || Math.abs(point.y - prev.y) > COORD_EPS) {
            deduped.push({ x: point.x, y: point.y });
        }
    }
    if (deduped.length <= 2)
        return deduped;
    const simplified = [deduped[0]];
    for (let index = 1; index < deduped.length - 1; index += 1) {
        const prev = simplified[simplified.length - 1];
        const curr = deduped[index];
        const next = deduped[index + 1];
        const sameHorizontal = Math.abs(prev.y - curr.y) <= COORD_EPS &&
            Math.abs(curr.y - next.y) <= COORD_EPS &&
            (curr.x - prev.x) * (next.x - curr.x) >= 0;
        const sameVertical = Math.abs(prev.x - curr.x) <= COORD_EPS &&
            Math.abs(curr.x - next.x) <= COORD_EPS &&
            (curr.y - prev.y) * (next.y - curr.y) >= 0;
        if (!sameHorizontal && !sameVertical) {
            simplified.push(curr);
        }
    }
    simplified.push(deduped[deduped.length - 1]);
    return simplified;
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
    // 1. Crossings (different nets) and same-net crossing junctions (c).
    for (const h of horizontalSegments) {
        const hMinX = Math.min(h.x1, h.x2);
        const hMaxX = Math.max(h.x1, h.x2);
        const hy = h.y1;
        for (const v of verticalSegments) {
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
