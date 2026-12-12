"use client";

import { BUILDING_LENGTH_FT, BUILDING_WIDTH_FT, floors, tourSpaceCopy } from "@/content/tourSpace";
import { labelPoint } from "@/lib/tourGeometry";

/**
 * 2D floor plans drawn from the same room data as the 3D model, for browsers without WebGL
 * (or when the 3D scene fails). Selecting a room opens the same room card.
 */
export function FloorPlanFallback({
  selectedRoomId,
  onSelect,
}: {
  selectedRoomId: string | null;
  onSelect: (roomId: string) => void;
}) {
  const pad = 2;
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto bg-light-gold/60 p-4 sm:p-6" data-testid="tour-fallback">
      <p className="font-dm-sans text-body-extra-small text-ground">{tourSpaceCopy.fallbackNote}</p>
      {floors.map((floor) => (
        <figure key={floor.id} className="flex flex-col gap-2">
          <figcaption className="font-dm-sans text-label-small uppercase tracking-[0.12em] text-ground">{floor.label}</figcaption>
          <svg
            viewBox={`${-pad} ${-pad} ${BUILDING_LENGTH_FT + pad * 2} ${BUILDING_WIDTH_FT + pad * 2}`}
            className="w-full"
            role="group"
            aria-label={`${floor.label} plan`}
          >
            <rect x={0} y={0} width={BUILDING_LENGTH_FT} height={BUILDING_WIDTH_FT} fill="#f5f3ef" stroke="#435245" strokeWidth={0.8} />
            {floor.rooms.map((room) => {
              const selected = room.id === selectedRoomId;
              return (
                <polygon
                  key={room.id}
                  points={room.polygon.map((p) => p.join(",")).join(" ")}
                  fill={selected ? "#571c2b" : room.featured ? "#eae3cc" : "#f5f3ef"}
                  fillOpacity={selected ? 0.35 : 1}
                  stroke="#435245"
                  strokeWidth={0.25}
                  className="cursor-pointer hover:fill-[#ecc63f]"
                  onClick={() => onSelect(room.id)}
                >
                  <title>{room.name}</title>
                </polygon>
              );
            })}
            {floor.walls.map(([a, b], i) => (
              <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#435245" strokeWidth={0.5} pointerEvents="none" />
            ))}
            {floor.columns.map(([x, y], i) => (
              <rect key={i} x={x - 0.45} y={y - 0.45} width={0.9} height={0.9} fill="#435245" pointerEvents="none" />
            ))}
            {floor.rooms
              .filter((r) => r.featured)
              .map((room) => {
                const [x, y] = labelPoint(room.polygon);
                const xs = room.polygon.map((p) => p[0]);
                const roomWidth = Math.max(...xs) - Math.min(...xs);
                // Roughly 0.62 em per uppercase character; keep the label inside its room.
                const fontSize = Math.min(room.capacity ? 3.2 : 2.2, (roomWidth * 0.9) / (room.name.length * 0.62));
                return (
                  <text
                    key={room.id}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={fontSize}
                    fill="#435245"
                    className="font-dm-sans uppercase"
                    pointerEvents="none"
                  >
                    {room.name}
                  </text>
                );
              })}
          </svg>
        </figure>
      ))}
    </div>
  );
}
