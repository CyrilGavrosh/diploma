import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Building } from "./types";

const demo: Record<string, [number, number]> = {
  "Альфа1ул. Учебная, 1": [53.908, 27.56],
  "Альфа2ул. Учебная, 2": [53.89, 27.58],
  "Бета3ул. Учебная, 3": [53.93, 27.61],
  "Гамма4ул. Учебная, 5": [52.09, 23.69],
};
export default function CampusMap({
  rows,
  onBuilding,
  open,
}: {
  rows: Building[];
  onBuilding?: (id: number) => void;
  open: (id: number) => void;
}) {
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () =>
      setMotion(
        !media.matches && !document.documentElement.hasAttribute("data-still"),
      );
    update();
    media.addEventListener("change", update);
    window.addEventListener("chance-motion", update);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("chance-motion", update);
    };
  }, []);
  const ref = useRef<HTMLDivElement>(null);
  const [failed, fail] = useState(false);
  const [missing, count] = useState(0);
  useEffect(() => {
    const map = L.map(ref.current!, {
      zoomControl: false,
      trackResize: false,
      scrollWheelZoom: false,
      zoomAnimation: motion,
      fadeAnimation: motion,
      markerZoomAnimation: motion,
      inertia: motion,
    }).setView([53.4, 27.5], 7);
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      },
    );
    tiles
      .on("tileerror", () => fail(true))
      .on("tileload", () => fail(false))
      .addTo(map);
    L.control
      .zoom({ zoomInTitle: "Приблизить карту", zoomOutTitle: "Отдалить карту" })
      .addTo(map);
    const markers = L.layerGroup().addTo(map);
    const entries: { b: Building; pos: L.LatLngTuple }[] = [];
    const points: L.LatLngTuple[] = [];
    for (const b of rows) {
      const pos: L.LatLngTuple | undefined =
        b.lat != null && b.lng != null
          ? [b.lat, b.lng]
          : demo[b.name + b.id + b.address];
      if (!pos) continue;
      points.push(pos);
      entries.push({ pos, b });
    }
    function draw() {
      const active = document.activeElement;
      const building =
        active instanceof HTMLElement && map.getContainer().contains(active)
          ? active.dataset.building
          : undefined;
      markers.clearLayers();
      const groups: (typeof entries)[] = [];
      for (const item of entries) {
        const group = groups.find(
          (g) =>
            map
              .latLngToLayerPoint(g[0].pos)
              .distanceTo(map.latLngToLayerPoint(item.pos)) < 38,
        );
        if (group) group.push(item);
        else groups.push([item]);
      }
      for (const group of groups) {
        const { b, pos } = group[0],
          multi = group.length > 1;
        const label = document.createElement("span");
        label.textContent = multi
          ? "Корпусов: " + group.length
          : b.name + " · " + b.address;
        const marker = L.marker(pos, {
          title: label.textContent,
          alt: label.textContent,
          icon: L.divIcon({
            className: multi ? "pin cluster" : "pin",
            html:
              "<b>" +
              (multi ? group.length : onBuilding ? rows.indexOf(b) + 1 : "◆") +
              "</b>",
            iconSize: [34, 34],
          }),
        })
          .bindTooltip(label)
          .addTo(markers);
        const pin = marker.getElement();
        const action = multi && map.getZoom() < 18 ? "Приблизить" : "Открыть";
        pin?.setAttribute("aria-label", action + ". " + label.textContent);
        if (pin) {
          pin.dataset.building = String(b.id);
          if (group.some((item) => String(item.b.id) === building))
            pin.focus({ preventScroll: true });
        }
        pin?.addEventListener("keydown", (event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          event.stopPropagation();
          if (event.repeat) return;
          marker.fire("click", { latlng: pos });
          if (multi && map.getZoom() === 18)
            marker.getPopup()?.getElement()?.querySelector("button")?.focus();
        });
        if (!multi)
          marker.on("click", () =>
            onBuilding ? onBuilding(b.id) : open(b.institution),
          );
        else if (map.getZoom() < 18)
          marker.on("click", () =>
            map.setView(pos, Math.min(18, map.getZoom() + 4)),
          );
        else {
          const choices = document.createElement("div");
          for (const item of group) {
            const button = document.createElement("button");
            button.textContent = item.b.name + " · " + item.b.address;
            button.onclick = () =>
              onBuilding ? onBuilding(item.b.id) : open(item.b.institution);
            choices.append(button);
          }
          marker.bindPopup(choices, { closeButton: false });
          choices.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              marker.closePopup();
              pin?.focus();
            }
          });
          const close = document.createElement("button");
          close.textContent = "Закрыть список корпусов";
          close.onclick = () => {
            marker.closePopup();
            pin?.focus();
          };
          choices.append(close);
        }
      }
    }
    const fit = () => {
      if (points.length)
        map.fitBounds(points, {
          padding: [52, 86],
          maxZoom: onBuilding ? 18 : 14,
          animate: false,
        });
    };
    const observer = new ResizeObserver(() => {
      const previous = map.getSize();
      map.invalidateSize({ animate: false });
      if (!previous.equals(map.getSize())) fit();
    });
    observer.observe(ref.current!);
    map.on("zoomend", draw);
    count(rows.length - points.length);
    fit();
    draw();
    return () => {
      observer.disconnect();
      map.off("zoomend", draw);
      map.remove();
    };
  }, [rows, motion]);
  return (
    <div>
      <div
        role="region"
        className="map"
        ref={ref}
        aria-label="Карта корпусов"
      />
      {failed && (
        <p role="status">
          Не удалось загрузить карту. Адреса доступны в списке.
        </p>
      )}
      {missing > 0 && <p>Корпусов без координат — {missing}</p>}
    </div>
  );
}
