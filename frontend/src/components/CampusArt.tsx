type Props = { variant: number };
export default function CampusArt({ variant: v }: Props) {
  const [sky, hill, wall, shade, glass] = [
    ["#ffe6cf", "#fac0a0", "#fff3dc", "#e68059", "#784353"],
    ["#dfdeff", "#b1aff6", "#fff9ef", "#8683d6", "#454595"],
    ["#c7efec", "#8cd4c8", "#f4f6df", "#4da6a7", "#215670"],
  ][v];
  function block(x: number, y: number, n: number) {
    return (
      <g transform={"translate(" + x + " " + y + ")"}>
        <rect width={n * 16 + 12} height="150" fill={wall} />
        <rect width={n * 16 + 12} height="6" fill={glass} />
        <rect x={n * 16 + 12} width="12" height="150" fill={shade} />
        {Array.from({ length: n * 5 }, (_, i) => (
          <g
            key={i}
            transform={
              "translate(" +
              (8 + (i % n) * 16) +
              " " +
              (12 + Math.floor(i / n) * 22) +
              ")"
            }
          >
            <rect width="11" height="15" fill={glass} />
            <path d="M1 1h9v4H1z" fill={shade} />
          </g>
        ))}
      </g>
    );
  }
  return (
    <svg
      className="campus"
      viewBox="0 0 400 150"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <rect width="400" height="150" fill={sky} />
      <circle cx={v === 2 ? 120 : 276} cy="60" r="36" fill="#ffb452" />
      <path d="M0 94Q59 40 158 95T400 66V150H0" fill={hill} />
      <path
        fill="white"
        d="M50 54q4-10 15-8 12-24 31 0 14-1 20 8zM274 34q5-7 11-6 10-17 24 0 12 0 14 6z"
      />
      <path
        d="M137 28q5-2 9 4 3-6 9-5M155 19q5-1 8 4 3-5 8-5"
        stroke={glass}
        strokeWidth="2"
        fill="none"
      />
      {block(56, v === 2 ? 72 : 85, 8)}
      {block(205, v === 0 ? 62 : 85, 7)}
      {v === 1 ? (
        <g>
          {block(149, 66, 5)}
          <path fill={glass} d="M138 70l58-38 58 38z" />
          <path fill={wall} d="M149 66l47-29 47 29z" />
          <circle cx="196" cy="55" r="7" fill={shade} />
          {[153, 174, 207, 228].map((x) => (
            <rect
              key={x}
              x={x}
              y="72"
              width="9"
              height="70"
              fill={wall}
              stroke={shade}
            />
          ))}
        </g>
      ) : v === 2 ? (
        <g>
          {block(175, 26, 4)}
          {block(114, 95, 5)}
          <path fill={glass} d="M165 22h102v7H165zM106 91h110v7H106z" />
        </g>
      ) : (
        <g>
          {block(151, 57, 4)}
          <path fill={glass} d="M140 57l50-30 50 30zM245 62l33-24 49 24z" />
          <circle fill={wall} cx="190" cy="45" r="7" />
        </g>
      )}
      <path d="M0 145Q100 128 200 142T400 131V160H0" fill={shade} />
      {[34, 72, 303, 362, 396].map((x, i) => (
        <g key={x} transform={"translate(" + x + " 145)"}>
          <ellipse
            cy={-32}
            rx={i % 2 ? 17 : 24}
            ry={i % 2 ? 26 : 44}
            fill={i % 2 ? shade : glass}
          />
          <path
            d="M0 4v-51m0 29l-10-10m10 3l9-10"
            stroke={wall}
            fill="none"
            strokeWidth="1.5"
          />
        </g>
      ))}
      <path
        d="M0 145q19-39 47-14 40-28 75 19h158q24-34 60-20 25-32 60-4v24H0"
        fill={glass}
      />
    </svg>
  );
}
