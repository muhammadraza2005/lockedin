import Link from "next/link";

export default function NotFound() {
  return (
    <main className="state">
      <h1>This page does not exist</h1>
      <Link className="btn" href="/">Go home</Link>
    </main>
  );
}
