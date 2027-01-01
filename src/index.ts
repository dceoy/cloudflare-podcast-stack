export function handleRequest(): Response {
  return new Response("work in progress", {
    status: 501,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export default {
  fetch: handleRequest,
};
