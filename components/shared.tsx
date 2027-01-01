import Image from "next/image";
export function Art({ id = 0 }: { id?: number }) {
  const file = ["HiwVZ", "xh94P", "tR01V", "R3H00p", "T7kI6", "RsDn9", "bAoxo"][
    id
  ];
  return (
    <Image
      unoptimized
      className="cover"
      width={396}
      height={420}
      alt=""
      src={`/art/${file}.png`}
    />
  );
}
