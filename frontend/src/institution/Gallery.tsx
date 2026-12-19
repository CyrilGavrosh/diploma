import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { photos } from "./photos";
import CampusArt from "../components/CampusArt";
export default function Gallery({
  website,
  uploads = [],
  id,
}: {
  website: string;
  uploads?: { src: string; alt: string }[];
  id: number;
}) {
  const list: {
      src: string;
      alt: string;
      original?: string;
      license?: string;
    }[] = [...uploads, ...photos(website)],
    [index, select] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  if (!list.length)
    return (
      <div className="gallery">
        <CampusArt variant={id % 3} />
      </div>
    );
  const image = list[index];
  const media = (
    <>
      <img src={image.src} alt={image.alt} />
      <div className="slider">
        <button
          aria-label="Предыдущее фото"
          onClick={() => select((index + list.length - 1) % list.length)}
        >
          <ChevronLeft />
        </button>
        <span aria-live="polite" aria-atomic="true">
          <span className="srText">Фото. {image.alt}. </span>
          {index + 1} / {list.length}
        </span>
        <button
          aria-label="Следующее фото"
          onClick={() => select((index + 1) % list.length)}
        >
          <ChevronRight />
        </button>
      </div>
    </>
  );
  return (
    <figure>
      <div className="gallery">
        {media}
        <button
          className="zoom"
          aria-label="Увеличить фото"
          onClick={() => modal.current?.showModal()}
        >
          <Maximize2 />
        </button>
      </div>
      <figcaption>
        {image.original && image.license ? (
          <>
            Фото <a href={image.original}>Homoatrox</a>, 2019 ·{" "}
            <a
              href={
                "https://creativecommons.org/licenses/by-sa/" +
                image.license +
                "/"
              }
            >
              CC BY-SA {image.license}
            </a>
          </>
        ) : (
          image.alt
        )}
      </figcaption>
      <dialog className="lightbox" ref={modal} aria-label="Фотографии">
        <button
          className="zoom"
          aria-label="Закрыть фото"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        {media}
      </dialog>
    </figure>
  );
}
