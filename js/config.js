/*
 * 교사용 설정 파일 — 이 파일만 고치면 됩니다.
 */
window.RC_CONFIG = {
  // google-apps-script/Code.gs 를 웹 앱으로 배포한 뒤 받은 주소(…/exec)를 넣으세요.
  // 비워 두면 '체험 모드'로 열려서 화면만 써 볼 수 있고, 아무것도 저장되지 않습니다.
  WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbwyg-2ZfXsEprloOlCruP2Qs1TGnSEVf9IAUhVTxRoPIZbOzj_8JuWIw5N7UIHnqmUNVw/exec',

  // Code.gs 의 TOKEN 과 같은 값. 화면 코드에 보이므로 비밀번호가 아니라 엉뚱한 요청을 거르는 표식입니다.
  TOKEN: 'rc-ult39id6byor',

  // 화면 위에 보일 이름
  CLASS_LABEL: '2학년 1반',

  // 학번 확인 코드 칸을 보일지(Code.gs [설정] 탭의 '학번 확인 코드 사용'과 맞추세요)
  USE_CODE: true,

  // 최소 글자 수(Code.gs 의 MIN 과 같게)
  MIN: { quote: 10, scene: 40, career: 80 },

  // 브라우저 임시 저장 이름(같은 주소에서 다른 양식을 운영할 때만 바꾸세요)
  STORAGE_PREFIX: 'rc2027'
};
