export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <h1 className="text-3xl font-semibold">This page could not be found</h1>
        {/* The home page is a static file, so this must be a full page load. */}
        <a className="mt-6 inline-block underline underline-offset-4" href="/index.html">
          Go back to the home page
        </a>
      </div>
    </main>
  );
}
