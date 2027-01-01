export default function Home() {
  return (
    <main>
      <h1>
        <span aria-hidden="true">
          {[20, 38, 26, 44, 16].map((height) => (
            <i key={height} style={{ height }} />
          ))}
        </span>
        OpenMusik
      </h1>
    </main>
  );
}
