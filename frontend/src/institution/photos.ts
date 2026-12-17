const originals = [
  "BSUIR_—_БДУІР_—_БГУИР_—_8th_campus_(03).jpg",
  "BSUIR_—_БДУІР_—_БГУИР_—_8th_campus_(01).jpg",
  "Minsk_State_Linguistic_University_1.jpg",
  "Minsk_State_Linguistic_University_2.jpg",
];
const labels = [
  "Корпус № 8 БГУИР за деревьями на улице Козлова",
  "Дорожка к центральному входу корпуса № 8 БГУИР",
  "Здание университета иностранных языков со стороны перекрёстка",
  "Вид на университет иностранных языков от пешеходного перехода",
];
export function photos(site: string) {
  const ids =
    site === "https://iit.bsuir.by/"
      ? [1, 0]
      : site === "https://bsufl.by/"
        ? [2, 3]
        : [];
  return ids.map((i) => ({
    src: "/campuses/" + i + ".jpg",
    alt: labels[i],
    original:
      "https://commons.wikimedia.org/wiki/File:" +
      encodeURIComponent(originals[i]),
    license: i < 2 ? "3.0" : "4.0",
  }));
}
