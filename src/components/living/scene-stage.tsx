import type { CSSProperties } from "react";

/**
 * A page's place in three depths: the room at the back, the object in the middle,
 * and one thing close to the eye. The layers part as the page scrolls (CSS only).
 */
export function SceneStage({
  obj,
  place,
  light,
  lay,
  front,
}: {
  obj?: string;
  place?: string;
  light: string;
  lay: "break" | "crop" | "float" | "room";
  front?: string;
}) {
  return (
    <div className="st" data-lay={lay} data-obj={obj} data-place={place} style={{ "--st": light } as CSSProperties} aria-hidden="true">
      <div className="st-room">
        {place && (
          <img
            className="st-place"
            src={place === "river" ? "/brand/scene/paknam-river.webp" : `/brand/scene/place-${place}.webp`}
            alt=""
            decoding="async"
          />
        )}
        <i className="st-light" />
        {lay === "crop" && obj && <img key={obj} className="st-obj" src={`/brand/scene/obj-${obj}.webp`} alt="" />}
      </div>
      {lay !== "crop" && lay !== "room" && (
        <>
          <i className="st-shadow" />
          <img key={obj} className="st-obj" src={`/brand/scene/obj-${obj}.webp`} alt="" />
        </>
      )}
      {front && <img className="st-front" src={`/brand/scene/obj-${front}.webp`} alt="" decoding="async" />}
    </div>
  );
}
