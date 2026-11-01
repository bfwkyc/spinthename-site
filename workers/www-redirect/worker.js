// www.spinthename.net 으로 들어온 요청을 spinthename.net 의 같은 주소로 영구 이동(301)시킨다.
// 경로와 쿼리는 그대로 둔다. 본 사이트(정적 파일)는 따로 올라가 있고 이 Worker는 건드리지 않는다.
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.protocol = 'https:';
    url.hostname = 'spinthename.net';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  },
};
