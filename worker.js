export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 之後可以在這裡接 API 或私人照片權限驗證
    if (url.pathname.startsWith("/api/")) {
      return new Response(JSON.stringify({ ok: true, message: "Worker API 運作中" }), {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    // 其餘網址交給原本的靜態網站
    return env.ASSETS.fetch(request);
  },
};
