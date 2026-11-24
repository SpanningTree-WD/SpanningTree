import type { Language } from './locale'
import { authoringMessages } from './authoringMessages'
import { presenterMessages } from './presenterMessages'

// Only interface copy belongs here. User-authored content is rendered verbatim.
export const messages: Record<string, Record<Language, string>> = {
  ...authoringMessages,
  ...presenterMessages,
  "수학 글 목록": {"ko": "수학 글 목록", "en": "Mathematics archive"},
  "모든 유형": {"ko": "모든 유형", "en": "All types"},
  "모든 연도": {"ko": "모든 연도", "en": "All years"},
  "전체 글 보기": {"ko": "전체 글 보기", "en": "Show all articles"},
  "목록 대표 그림": {"ko": "목록 대표 그림", "en": "Archive thumbnail"},
  "선택 안 함": {"ko": "선택 안 함", "en": "None"},
  "기존 대표 사진": {"ko": "기존 대표 사진", "en": "Existing cover photo"},
  "본문에서 사라진 항목": {"ko": "본문에서 사라진 항목", "en": "Item no longer in the article"},
  "불러오는 중…": {"ko": "불러오는 중…", "en": "Loading…"},
  "독립 수식": {"ko": "독립 수식", "en": "Display equation"},
  "인라인 수식": {"ko": "인라인 수식", "en": "Inline equation"},
  "본문에 삽입한 사진, 도형 또는 수식을 고르세요. 선택은 글을 저장할 때 목록에 반영됩니다.": {"ko": "본문에 삽입한 사진, 도형 또는 수식을 고르세요. 선택은 글을 저장할 때 목록에 반영됩니다.", "en": "Choose an image, diagram or equation from the article. Save the article to update its thumbnail."},
  "본문 그림 후보를 불러올 수 없습니다.": {"ko": "본문 그림 후보를 불러올 수 없습니다.", "en": "Could not load thumbnail options."},
  "선택한 항목이 본문에서 변경되거나 삭제되어 목록에 표시되지 않습니다.": {"ko": "선택한 항목이 본문에서 변경되거나 삭제되어 목록에 표시되지 않습니다.", "en": "The selected item changed or was removed. It will not appear in the archive."},
  "사진": {"ko": "사진", "en": "Image"},
  "Main": {
    "ko": "홈",
    "en": "Main"
  },
  "About": {
    "ko": "소개",
    "en": "About"
  },
  "People": {
    "ko": "구성원",
    "en": "People"
  },
  "Activities": {
    "ko": "활동",
    "en": "Activities"
  },
  "Publications": {
    "ko": "출판물",
    "en": "Publications"
  },
  "Mathematics": {
    "ko": "수학 자료",
    "en": "Mathematics"
  },
  "Activity": {
    "ko": "활동",
    "en": "Activity"
  },
  "Publication": {
    "ko": "출판물",
    "en": "Publication"
  },
  "About Spanning Tree": {
    "ko": "스패닝트리 소개",
    "en": "About Spanning Tree"
  },
  "What We Do": {
    "ko": "주요 활동",
    "en": "What We Do"
  },
  "Archive": {
    "ko": "자료실",
    "en": "Archive"
  },
  "Contact": {
    "ko": "문의",
    "en": "Contact"
  },
  "Gallery": {
    "ko": "사진 모음",
    "en": "Gallery"
  },
  "About this publication": {
    "ko": "출판물 소개",
    "en": "About this publication"
  },
  "Editors": {
    "ko": "편집",
    "en": "Editors"
  },
  "Contributors": {
    "ko": "참여자",
    "en": "Contributors"
  },
  "Connections": {
    "ko": "연결 자료",
    "en": "Connections"
  },
  "Related Content": {
    "ko": "관련 자료",
    "en": "Related Content"
  },
  "Featured Activities": {
    "ko": "주요 활동",
    "en": "Featured Activities"
  },
  "Latest Mathematics": {
    "ko": "최근 수학 자료",
    "en": "Latest Mathematics"
  },
  "View all →": {
    "ko": "전체 보기 →",
    "en": "View all →"
  },
  "Read More →": {
    "ko": "자세히 보기 →",
    "en": "Read More →"
  },
  "Spanning Tree Publications": {
    "ko": "스패닝트리 출판물",
    "en": "Spanning Tree Publications"
  },
  "Record Not Found": {
    "ko": "자료를 찾을 수 없습니다",
    "en": "Record Not Found"
  },
  "Page Not Found": {
    "ko": "페이지를 찾을 수 없습니다",
    "en": "Page Not Found"
  },
  "Return to Main": {
    "ko": "홈으로 돌아가기",
    "en": "Return to Main"
  },
  "Return to Main →": {
    "ko": "홈으로 돌아가기 →",
    "en": "Return to Main →"
  },
  "Archive unavailable": {
    "ko": "자료를 불러오지 못했습니다",
    "en": "Archive unavailable"
  },
  "Loading archive": {
    "ko": "자료를 불러오는 중입니다",
    "en": "Loading archive"
  },
  "No results": {
    "ko": "검색 결과가 없습니다",
    "en": "No results"
  },
  "Spanning Tree home": {
    "ko": "스패닝트리 홈",
    "en": "Spanning Tree home"
  },
  "Primary navigation": {
    "ko": "주 메뉴",
    "en": "Primary navigation"
  },
  "© Spanning Tree. All rights reserved.": {
    "ko": "© Spanning Tree. All rights reserved.",
    "en": "© Spanning Tree. All rights reserved."
  },
  "자료 검색": {
    "ko": "자료 검색",
    "en": "Search"
  },
  "자료 필터": {
    "ko": "자료 필터",
    "en": "Archive filters"
  },
  "필터 초기화": {
    "ko": "필터 초기화",
    "en": "Reset filters"
  },
  "필터 닫기": {
    "ko": "필터 닫기",
    "en": "Hide filters"
  },
  "필터 열기": {
    "ko": "필터 열기",
    "en": "Show filters"
  },
  "정렬": {
    "ko": "정렬",
    "en": "Sort"
  },
  "최신순": {
    "ko": "최신순",
    "en": "Newest first"
  },
  "오래된순": {
    "ko": "오래된순",
    "en": "Oldest first"
  },
  "제목순": {
    "ko": "제목순",
    "en": "Title"
  },
  "검색어": {
    "ko": "검색어",
    "en": "Search terms"
  },
  "검색": {
    "ko": "검색",
    "en": "Search"
  },
  "초기화": {
    "ko": "초기화",
    "en": "Reset"
  },
  "제목, 본문, 작성자 검색": {
    "ko": "제목, 본문, 작성자 검색",
    "en": "Search titles, content, and authors"
  },
  "개 결과": {
    "ko": "개 결과",
    "en": " results"
  },
  "전체": {
    "ko": "전체",
    "en": "All"
  },
  "연도": {
    "ko": "연도",
    "en": "Year"
  },
  "분야": {
    "ko": "분야",
    "en": "Field"
  },
  "유형": {
    "ko": "유형",
    "en": "Type"
  },
  "자료 종류": {
    "ko": "자료 종류",
    "en": "Content type"
  },
  "첨부 파일": {
    "ko": "첨부 파일",
    "en": "Attachments"
  },
  "PDF 다운로드": {
    "ko": "PDF 다운로드",
    "en": "Download PDF"
  },
  "연결된 공개 기록이 없습니다.": {
    "ko": "연결된 공개 기록이 없습니다.",
    "en": "No related public records."
  },
  "활동·교류 등 동아리 관련 문의는 아래 이메일로 보내 주세요.": {
    "ko": "활동·교류 등 동아리 관련 문의는 아래 이메일로 보내 주세요.",
    "en": "For questions about club activities or exchanges, please email us below."
  },
  "Spanning Tree의 다양한 활동과 프로젝트를 확인하세요.": {
    "ko": "Spanning Tree의 다양한 활동과 프로젝트를 확인하세요.",
    "en": "Explore the activities and projects of Spanning Tree."
  },
  "활동 기록을 불러오지 못했습니다.": {
    "ko": "활동 기록을 불러오지 못했습니다.",
    "en": "Unable to load activities."
  },
  "활동 기록을 불러오는 중입니다.": {
    "ko": "활동 기록을 불러오는 중입니다.",
    "en": "Loading activities."
  },
  "선택한 조건에 맞는 공개 활동이 없습니다.": {
    "ko": "선택한 조건에 맞는 공개 활동이 없습니다.",
    "en": "No published activities match these filters."
  },
  "최신 기록을 불러오지 못했습니다.": {
    "ko": "최신 기록을 불러오지 못했습니다.",
    "en": "Unable to load recent records."
  },
  "최신 공개 기록을 불러오는 중입니다.": {
    "ko": "최신 공개 기록을 불러오는 중입니다.",
    "en": "Loading recent public records."
  },
  "수학 기록을 불러오지 못했습니다.": {
    "ko": "수학 기록을 불러오지 못했습니다.",
    "en": "Unable to load mathematics resources."
  },
  "수학 기록을 불러오는 중입니다.": {
    "ko": "수학 기록을 불러오는 중입니다.",
    "en": "Loading mathematics resources."
  },
  "수학의 다양한 분야를 탐구한 lecture note, article, problem set을 살펴보세요.": {
    "ko": "수학의 다양한 분야를 탐구한 lecture note, article, problem set을 살펴보세요.",
    "en": "Explore lecture notes, articles, and problem sets across mathematics."
  },
  "선택한 조건에 맞는 공개 자료가 없습니다.": {
    "ko": "선택한 조건에 맞는 공개 자료가 없습니다.",
    "en": "No published resources match these filters."
  },
  "요청한 공개 기록을 찾을 수 없습니다.": {
    "ko": "요청한 공개 기록을 찾을 수 없습니다.",
    "en": "The requested public record could not be found."
  },
  "요청하신 페이지를 찾을 수 없습니다.": {
    "ko": "요청하신 페이지를 찾을 수 없습니다.",
    "en": "The requested page could not be found."
  },
  "Spanning Tree의 기수별 구성원 명단입니다.": {
    "ko": "Spanning Tree의 기수별 구성원 명단입니다.",
    "en": "Spanning Tree members, grouped by cohort."
  },
  "명단을 불러오지 못했습니다.": {
    "ko": "명단을 불러오지 못했습니다.",
    "en": "Unable to load members."
  },
  "잠시만 기다려 주세요.": {
    "ko": "잠시만 기다려 주세요.",
    "en": "Please wait."
  },
  "명단을 준비하고 있습니다.": {
    "ko": "명단을 준비하고 있습니다.",
    "en": "The member list is being prepared."
  },
  "명단을 불러오고 있습니다": {
    "ko": "명단을 불러오고 있습니다",
    "en": "Loading members"
  },
  "등록된 구성원이 없습니다": {
    "ko": "등록된 구성원이 없습니다",
    "en": "No members yet"
  },
  "명단을 불러오고 있습니다.": {
    "ko": "명단을 불러오고 있습니다.",
    "en": "Loading members."
  },
  "(학년 장)": {
    "ko": "(학년 장)",
    "en": "(cohort leader)"
  },
  "두꺼운 테두리: 학년 장": {
    "ko": "두꺼운 테두리: 학년 장",
    "en": "Thick border: cohort leader"
  },
  "출판 기록을 불러오지 못했습니다.": {
    "ko": "출판 기록을 불러오지 못했습니다.",
    "en": "Unable to load publications."
  },
  "출판 기록을 불러오는 중입니다.": {
    "ko": "출판 기록을 불러오는 중입니다.",
    "en": "Loading publications."
  },
  "Spanning Tree가 만들어 낸 책, Notes, Proceedings, Report를 소개합니다.": {
    "ko": "Spanning Tree가 만들어 낸 책, Notes, Proceedings, Report를 소개합니다.",
    "en": "Discover books, notes, proceedings, and reports by Spanning Tree."
  },
  "선택한 조건에 맞는 공개 출판물이 없습니다.": {
    "ko": "선택한 조건에 맞는 공개 출판물이 없습니다.",
    "en": "No published publications match these filters."
  },
  "활동·수학 자료·출판물의 제목, 본문, 작성자를 검색합니다. 여러 단어는 공백으로 구분해 주세요.": {
    "ko": "활동·수학 자료·출판물의 제목, 본문, 작성자를 검색합니다. 여러 단어는 공백으로 구분해 주세요.",
    "en": "Search titles, content, and authors across activities, mathematics, and publications. Separate terms with spaces."
  },
  "연결을 확인하고 새로고침해 주세요.": {
    "ko": "연결을 확인하고 새로고침해 주세요.",
    "en": "Check your connection and refresh."
  },
  "공개된 기록을 확인하고 있습니다.": {
    "ko": "공개된 기록을 확인하고 있습니다.",
    "en": "Loading public records."
  },
  "검색어를 바꾸거나 자료 종류 필터를 해제해 주세요.": {
    "ko": "검색어를 바꾸거나 자료 종류 필터를 해제해 주세요.",
    "en": "Try different search terms or clear the content type filter."
  },
  "다시 불러오기": {
    "ko": "다시 불러오기",
    "en": "Reload"
  },
  "다시 시도": {
    "ko": "다시 시도",
    "en": "Retry"
  },
  "← 활동 목록": {
    "ko": "← 활동 목록",
    "en": "← Activities"
  },
  "← 수학 자료 목록": {
    "ko": "← 수학 자료 목록",
    "en": "← Mathematics"
  },
  "← 출판물 목록": {
    "ko": "← 출판물 목록",
    "en": "← Publications"
  },
  "자료를 불러오고 있습니다.": {
    "ko": "자료를 불러오고 있습니다.",
    "en": "Loading records."
  },
  "작성": {
    "ko": "작성",
    "en": "Write"
  },
  "미리보기": {
    "ko": "미리보기",
    "en": "Preview"
  },
  "콘텐츠 관리": {
    "ko": "콘텐츠 관리",
    "en": "Content management"
  },
  "관리 홈": {
    "ko": "관리 홈",
    "en": "Dashboard"
  },
  "동아리 기록을 작성하고 공개 상태를 관리합니다.": {
    "ko": "동아리 기록을 작성하고 공개 상태를 관리합니다.",
    "en": "Write club records and manage their visibility."
  },
  "구성원 명단 관리 →": {
    "ko": "구성원 명단 관리 →",
    "en": "Manage members →"
  },
  "공개": {
    "ko": "공개",
    "en": "Published"
  },
  "비공개": {
    "ko": "비공개",
    "en": "Draft"
  },
  "목록 보기": {
    "ko": "목록 보기",
    "en": "View list"
  },
  "새로 작성": {
    "ko": "새로 작성",
    "en": "Create new"
  },
  "관리자 로그인": {
    "ko": "관리자 로그인",
    "en": "Administrator sign-in"
  },
  "Spanning Tree 관리": {
    "ko": "Spanning Tree 관리",
    "en": "Spanning Tree administration"
  },
  "관리자 기능이 아직 설정되지 않았습니다. 사이트 운영자에게 문의해 주세요.": {
    "ko": "관리자 기능이 아직 설정되지 않았습니다. 사이트 운영자에게 문의해 주세요.",
    "en": "Administration is not configured. Please contact the site operator."
  },
  "로그인 및 관리자 권한을 확인하고 있습니다.": {
    "ko": "로그인 및 관리자 권한을 확인하고 있습니다.",
    "en": "Checking sign-in and administrator access."
  },
  "이 계정에는 편집 권한이 없습니다. 관리자에게 아래 계정의 승인을 요청해 주세요.": {
    "ko": "이 계정에는 편집 권한이 없습니다. 관리자에게 아래 계정의 승인을 요청해 주세요.",
    "en": "This account has no editing permission. Ask an administrator to approve the account below."
  },
  "승인된 동아리 구성원의 Google 계정으로 로그인해 주세요.": {
    "ko": "승인된 동아리 구성원의 Google 계정으로 로그인해 주세요.",
    "en": "Sign in with an approved club member’s Google account."
  },
  "계정 식별번호:": {
    "ko": "계정 식별번호:",
    "en": "Account ID:"
  },
  "로그아웃": {
    "ko": "로그아웃",
    "en": "Sign out"
  },
  "← 공개 사이트": {
    "ko": "← 공개 사이트",
    "en": "← Public site"
  },
  "관리자": {
    "ko": "관리자",
    "en": "Administrator"
  },
  "활동": {
    "ko": "활동",
    "en": "Activities"
  },
  "수학 자료": {
    "ko": "수학 자료",
    "en": "Mathematics"
  },
  "출판물": {
    "ko": "출판물",
    "en": "Publications"
  },
  "구성원 명단": {
    "ko": "구성원 명단",
    "en": "Members"
  },
  "공개 사이트 ↗": {
    "ko": "공개 사이트 ↗",
    "en": "Public site ↗"
  },
  "승인된 관리자": {
    "ko": "승인된 관리자",
    "en": "Approved administrator"
  },
  "관리자 메뉴": {
    "ko": "관리자 메뉴",
    "en": "Administration menu"
  },
  "제목": {
    "ko": "제목",
    "en": "Title"
  },
  "공개 상태": {
    "ko": "공개 상태",
    "en": "Visibility"
  },
  "최근 수정일": {
    "ko": "최근 수정일",
    "en": "Last updated"
  },
  "관리": {
    "ko": "관리",
    "en": "Manage"
  },
  "수정": {
    "ko": "수정",
    "en": "Edit"
  },
  "삭제": {
    "ko": "삭제",
    "en": "Delete"
  },
  "등록된 자료가 없습니다. 새 자료를 작성해 주세요.": {
    "ko": "등록된 자료가 없습니다. 새 자료를 작성해 주세요.",
    "en": "No records yet. Create a new record."
  },
  "필수": {
    "ko": "필수",
    "en": "Required"
  },
  "선택해 주세요": {
    "ko": "선택해 주세요",
    "en": "Select an option"
  },
  "기존 분류": {
    "ko": "기존 분류",
    "en": "Existing category"
  },
  "여러 명은 쉼표로 구분": {
    "ko": "여러 명은 쉼표로 구분",
    "en": "Separate names with commas"
  },
  "목록": {
    "ko": "목록",
    "en": "list"
  },
  "작성 취소": {
    "ko": "작성 취소",
    "en": "Cancel editing"
  },
  "공개하기": {
    "ko": "공개하기",
    "en": "Publish"
  },
  "비공개로 전환": {
    "ko": "비공개로 전환",
    "en": "Unpublish"
  },
  "처리 중…": {
    "ko": "처리 중…",
    "en": "Processing…"
  },
  "Google로 로그인": {
    "ko": "Google로 로그인",
    "en": "Sign in with Google"
  },
  "임시 저장": {
    "ko": "임시 저장",
    "en": "Save draft"
  },
  "변경사항 저장": {
    "ko": "변경사항 저장",
    "en": "Save changes"
  },
  "마크다운으로 작성할 수 있습니다. 수식은 \\(…\\), 독립된 수식은 $$…$$로 감싸 주세요.": {
    "ko": "마크다운으로 작성할 수 있습니다. 수식은 \\(…\\), 독립된 수식은 $$…$$로 감싸 주세요.",
    "en": "You can use Markdown. Wrap inline math in \\(…\\) and display math in $$…$$."
  },
  "수학 분야": {
    "ko": "수학 분야",
    "en": "Mathematics fields"
  },
  "필수 · 여러 개 선택 가능": {
    "ko": "필수 · 여러 개 선택 가능",
    "en": "Required · Select multiple"
  },
  "분야를 선택하거나 원하는 이름을 추가하세요. 글을 저장하면 반영됩니다.": {
    "ko": "분야를 선택하거나 원하는 이름을 추가하세요. 글을 저장하면 반영됩니다.",
    "en": "Choose fields or add your own. Changes apply when you save the article."
  },
  "새 분야 이름": {
    "ko": "새 분야 이름",
    "en": "New field name"
  },
  "분야 추가": {
    "ko": "분야 추가",
    "en": "Add field"
  },
  "이름": {
    "ko": "이름",
    "en": "Name"
  },
  "기수": {
    "ko": "기수",
    "en": "Cohort"
  },
  "학년 장": {
    "ko": "학년 장",
    "en": "Cohort leader"
  },
  "학년 장은 공개 명단에서 두꺼운 테두리로 표시됩니다.": {
    "ko": "학년 장은 공개 명단에서 두꺼운 테두리로 표시됩니다.",
    "en": "Cohort leaders have a thick border in the public list."
  },
  "취소": {
    "ko": "취소",
    "en": "Cancel"
  },
  "구성원 관리": {
    "ko": "구성원 관리",
    "en": "Member management"
  },
  "이름·기수·학년 장을 관리합니다. 저장한 내용은 바로 공개됩니다.": {
    "ko": "이름·기수·학년 장을 관리합니다. 저장한 내용은 바로 공개됩니다.",
    "en": "Manage names, cohorts, and cohort leaders. Saved changes are public immediately."
  },
  "구성원 추가": {
    "ko": "구성원 추가",
    "en": "Add member"
  },
  "구성원 수정": {
    "ko": "구성원 수정",
    "en": "Edit member"
  },
  "공개 명단 보기 ↗": {
    "ko": "공개 명단 보기 ↗",
    "en": "Public members ↗"
  },
  "등록된 구성원이 없습니다. 구성원을 추가해 주세요.": {
    "ko": "등록된 구성원이 없습니다. 구성원을 추가해 주세요.",
    "en": "No members yet. Add a member."
  },
  "예: 39": {
    "ko": "예: 39",
    "en": "e.g. 39"
  },
  "저장 중…": {
    "ko": "저장 중…",
    "en": "Saving…"
  },
  "저장": {
    "ko": "저장",
    "en": "Save"
  },
  "삭제 중…": {
    "ko": "삭제 중…",
    "en": "Deleting…"
  },
  "삭제 확인": {
    "ko": "삭제 확인",
    "en": "Confirm deletion"
  },
  "구성원 삭제 확인": {
    "ko": "구성원 삭제 확인",
    "en": "Confirm member deletion"
  },
  "저장했습니다. 공개 명단에 반영되었습니다.": {
    "ko": "저장했습니다. 공개 명단에 반영되었습니다.",
    "en": "Saved. The public member list is updated."
  },
  "이 글의 첨부 파일": {
    "ko": "이 글의 첨부 파일",
    "en": "Attachments for this article"
  },
  "이 글의 사진·파일": {
    "ko": "이 글의 사진·파일",
    "en": "Photos and files for this article"
  },
  "파일을 선택하면 미리보기에 반영됩니다. 저장을 누르면 이 글에 함께 저장됩니다. 첨부 파일은 링크를 아는 누구나 열 수 있습니다.": {
    "ko": "파일을 선택하면 미리보기에 반영됩니다. 저장을 누르면 이 글에 함께 저장됩니다. 첨부 파일은 링크를 아는 누구나 열 수 있습니다.",
    "en": "Selected files appear in the preview. Saving attaches them to this article. Anyone with a file link can open it."
  },
  "대표 이미지 · 8MB 이하": {
    "ko": "대표 이미지 · 8MB 이하",
    "en": "Cover image · Up to 8MB"
  },
  "PDF · 20MB 이하": {
    "ko": "PDF · 20MB 이하",
    "en": "PDF · Up to 20MB"
  },
  "첨부 재시도 및 저장": {
    "ko": "첨부 재시도 및 저장",
    "en": "Retry attachments and save"
  },
  "현재 대표 이미지 ↗": {
    "ko": "현재 대표 이미지 ↗",
    "en": "Current cover image ↗"
  },
  "이 글에 첨부됨": {
    "ko": "이 글에 첨부됨",
    "en": "Attached to this article"
  },
  "이미지 첨부 해제": {
    "ko": "이미지 첨부 해제",
    "en": "Remove image attachment"
  },
  "PDF 첨부 해제": {
    "ko": "PDF 첨부 해제",
    "en": "Remove PDF attachment"
  },
  "이 글에 선택한 첨부 파일이 없습니다.": {
    "ko": "이 글에 선택한 첨부 파일이 없습니다.",
    "en": "No files selected for this article."
  },
  "첨부 해제도 저장 후 반영됩니다. 다른 글의 파일에는 영향을 주지 않습니다.": {
    "ko": "첨부 해제도 저장 후 반영됩니다. 다른 글의 파일에는 영향을 주지 않습니다.",
    "en": "Attachments are removed when you save. Files in other articles are unaffected."
  },
  "이 글에 첨부 예정 · 저장 필요": {
    "ko": "이 글에 첨부 예정 · 저장 필요",
    "en": "Selected for this article · Save required"
  },
  "파일 전송 중": {
    "ko": "파일 전송 중",
    "en": "Uploading file"
  },
  "파일 준비 중 · 완료되면 글에 자동 저장됩니다.": {
    "ko": "파일 준비 중 · 완료되면 글에 자동 저장됩니다.",
    "en": "Preparing file · It will attach automatically when ready."
  },
  "파일 준비 완료 · 글 저장 대기": {
    "ko": "파일 준비 완료 · 글 저장 대기",
    "en": "File ready · Waiting for article save"
  },
  "첨부 실패 · 파일을 다시 선택하지 않고 재시도할 수 있습니다.": {
    "ko": "첨부 실패 · 파일을 다시 선택하지 않고 재시도할 수 있습니다.",
    "en": "Attachment failed · Retry without selecting the file again."
  },
  "처리에 몇 분 걸릴 수 있습니다. 이 화면을 열어 두세요.": {
    "ko": "처리에 몇 분 걸릴 수 있습니다. 이 화면을 열어 두세요.",
    "en": "Processing may take a few minutes. Keep this page open."
  },
  "첨부 취소": {
    "ko": "첨부 취소",
    "en": "Cancel attachment"
  },
  "업로드 진행률": {
    "ko": "업로드 진행률",
    "en": "Upload progress"
  },
  "전송됨": {
    "ko": "전송됨",
    "en": "transferred"
  },
  "첨부 실패 · 아래에서 재시도": {
    "ko": "첨부 실패 · 아래에서 재시도",
    "en": "Attachment failed · Retry below"
  },
  "첨부 처리 중": {
    "ko": "첨부 처리 중",
    "en": "Processing attachment"
  },
  "작성 화면 전환": {
    "ko": "작성 화면 전환",
    "en": "Editor view"
  },
  "활동 수정": {
    "ko": "활동 수정",
    "en": "Edit activity"
  },
  "새 활동 작성": {
    "ko": "새 활동 작성",
    "en": "New activity"
  },
  "수학 자료 수정": {
    "ko": "수학 자료 수정",
    "en": "Edit mathematics resource"
  },
  "새 수학 자료 작성": {
    "ko": "새 수학 자료 작성",
    "en": "New mathematics resource"
  },
  "출판물 수정": {
    "ko": "출판물 수정",
    "en": "Edit publication"
  },
  "새 출판물 작성": {
    "ko": "새 출판물 작성",
    "en": "New publication"
  },
  "활동 날짜": {
    "ko": "활동 날짜",
    "en": "Activity date"
  },
  "활동 유형": {
    "ko": "활동 유형",
    "en": "Activity type"
  },
  "활동 내용": {
    "ko": "활동 내용",
    "en": "Activity content"
  },
  "자료 유형": {
    "ko": "자료 유형",
    "en": "Resource type"
  },
  "출판 유형": {
    "ko": "출판 유형",
    "en": "Publication type"
  },
  "작성자": {
    "ko": "작성자",
    "en": "Authors"
  },
  "본문": {
    "ko": "본문",
    "en": "Content"
  },
  "내용": {
    "ko": "내용",
    "en": "Content"
  },
  "출판 연도": {
    "ko": "출판 연도",
    "en": "Publication year"
  },
  "편집자": {
    "ko": "편집자",
    "en": "Editors"
  },
  "소개": {
    "ko": "소개",
    "en": "Description"
  },
  "내부 강연": {
    "ko": "내부 강연",
    "en": "Club lecture"
  },
  "포럼": {
    "ko": "포럼",
    "en": "Forum"
  },
  "미니 강연": {
    "ko": "미니 강연",
    "en": "Mini lecture"
  },
  "대회": {
    "ko": "대회",
    "en": "Competition"
  },
  "교류": {
    "ko": "교류",
    "en": "Exchange"
  },
  "워크숍": {
    "ko": "워크숍",
    "en": "Workshop"
  },
  "기타": {
    "ko": "기타",
    "en": "Other"
  },
  "강의 노트": {
    "ko": "강의 노트",
    "en": "Lecture notes"
  },
  "글": {
    "ko": "글",
    "en": "Article"
  },
  "문제 모음": {
    "ko": "문제 모음",
    "en": "Problem set"
  },
  "포스터": {
    "ko": "포스터",
    "en": "Poster"
  },
  "발표 자료": {
    "ko": "발표 자료",
    "en": "Presentation"
  },
  "대수학": {
    "ko": "대수학",
    "en": "Algebra"
  },
  "해석학": {
    "ko": "해석학",
    "en": "Analysis"
  },
  "정수론": {
    "ko": "정수론",
    "en": "Number theory"
  },
  "조합론": {
    "ko": "조합론",
    "en": "Combinatorics"
  },
  "기하학": {
    "ko": "기하학",
    "en": "Geometry"
  },
  "위상수학": {
    "ko": "위상수학",
    "en": "Topology"
  },
  "확률론": {
    "ko": "확률론",
    "en": "Probability"
  },
  "책": {
    "ko": "책",
    "en": "Book"
  },
  "보고서": {
    "ko": "보고서",
    "en": "Report"
  },
  "학술 자료집": {
    "ko": "학술 자료집",
    "en": "Proceedings"
  },
  "노트": {
    "ko": "노트",
    "en": "Notes"
  },
  "편집 권한이 없거나 변경되었습니다. 관리자에게 권한을 확인해 주세요.": {
    "ko": "편집 권한이 없거나 변경되었습니다. 관리자에게 권한을 확인해 주세요.",
    "en": "Editing permission is missing or has changed. Ask an administrator to check your access."
  },
  "서버에 연결하지 못했습니다. 입력 내용은 유지됩니다. 연결을 확인하고 다시 시도해 주세요.": {
    "ko": "서버에 연결하지 못했습니다. 입력 내용은 유지됩니다. 연결을 확인하고 다시 시도해 주세요.",
    "en": "Cannot connect to the server. Your input is preserved. Check your connection and retry."
  },
  "로그인이 취소되었습니다. 다시 시도할 수 있습니다.": {
    "ko": "로그인이 취소되었습니다. 다시 시도할 수 있습니다.",
    "en": "Sign-in was cancelled. You can retry."
  },
  "로그인 팝업이 차단되었습니다. 이 사이트의 팝업을 허용해 주세요.": {
    "ko": "로그인 팝업이 차단되었습니다. 이 사이트의 팝업을 허용해 주세요.",
    "en": "The sign-in popup was blocked. Allow popups for this site."
  },
  "로그인하지 못했습니다. 다시 시도하거나 사이트 운영자에게 문의해 주세요.": {
    "ko": "로그인하지 못했습니다. 다시 시도하거나 사이트 운영자에게 문의해 주세요.",
    "en": "Sign-in failed. Retry or contact the site operator."
  },
  "작업을 완료하지 못했습니다. 다시 시도해 주세요.": {
    "ko": "작업을 완료하지 못했습니다. 다시 시도해 주세요.",
    "en": "The operation failed. Please retry."
  },
  "자료가 존재하지 않습니다.": {
    "ko": "자료가 존재하지 않습니다.",
    "en": "This record does not exist."
  },
  "제목을 입력해 주세요.": {
    "ko": "제목을 입력해 주세요.",
    "en": "Enter a title."
  },
  "유형을 선택해 주세요.": {
    "ko": "유형을 선택해 주세요.",
    "en": "Select a type."
  },
  "활동 날짜를 선택해 주세요.": {
    "ko": "활동 날짜를 선택해 주세요.",
    "en": "Select the activity date."
  },
  "저장하지 않은 변경사항과 첨부 파일 선택을 취소하시겠습니까?": {
    "ko": "저장하지 않은 변경사항과 첨부 파일 선택을 취소하시겠습니까?",
    "en": "Discard unsaved changes and selected attachments?"
  },
  "이 자료를 공개하시겠습니까? 현재 입력 내용도 저장됩니다.": {
    "ko": "이 자료를 공개하시겠습니까? 현재 입력 내용도 저장됩니다.",
    "en": "Publish this record? Your current input will also be saved."
  },
  "이 자료를 비공개로 전환하시겠습니까? 저장하지 않은 변경사항은 반영되지 않습니다.": {
    "ko": "이 자료를 비공개로 전환하시겠습니까? 저장하지 않은 변경사항은 반영되지 않습니다.",
    "en": "Unpublish this record? Unsaved changes will not be applied."
  },
  "이 자료를 비공개로 전환하시겠습니까?": {
    "ko": "이 자료를 비공개로 전환하시겠습니까?",
    "en": "Unpublish this record?"
  },
  "이 자료를 공개하시겠습니까?": {
    "ko": "이 자료를 공개하시겠습니까?",
    "en": "Publish this record?"
  },
  "작성이 취소되었습니다.": {
    "ko": "작성이 취소되었습니다.",
    "en": "Editing cancelled."
  },
  "공개했습니다.": {
    "ko": "공개했습니다.",
    "en": "Published."
  },
  "비공개로 전환했습니다.": {
    "ko": "비공개로 전환했습니다.",
    "en": "Unpublished."
  },
  "저장했습니다.": {
    "ko": "저장했습니다.",
    "en": "Saved."
  },
  "JPEG, PNG, WebP 이미지 또는 PDF 파일을 선택해 주세요.": {
    "ko": "JPEG, PNG, WebP 이미지 또는 PDF 파일을 선택해 주세요.",
    "en": "Select a JPEG, PNG, WebP image or PDF."
  },
  "이미지는 8MB, PDF는 20MB까지 첨부할 수 있습니다.": {
    "ko": "이미지는 8MB, PDF는 20MB까지 첨부할 수 있습니다.",
    "en": "Images can be up to 8MB and PDFs up to 20MB."
  },
  "첨부 처리를 중단했습니다.": {
    "ko": "첨부 처리를 중단했습니다.",
    "en": "Attachment processing stopped."
  },
  "첨부 파일 처리가 완료되지 않았습니다. 다시 저장해 주세요.": {
    "ko": "첨부 파일 처리가 완료되지 않았습니다. 다시 저장해 주세요.",
    "en": "Attachment processing is incomplete. Save again."
  },
  "이름을 1~40자로 입력해 주세요.": {
    "ko": "이름을 1~40자로 입력해 주세요.",
    "en": "Enter a name of 1–40 characters."
  },
  "기수는 1~999 사이의 정수로 입력해 주세요.": {
    "ko": "기수는 1~999 사이의 정수로 입력해 주세요.",
    "en": "Enter a whole cohort number from 1 to 999."
  },
  "학년 장 여부를 확인해 주세요.": {
    "ko": "학년 장 여부를 확인해 주세요.",
    "en": "Check the cohort leader selection."
  },
  "관리자 권한을 확인하지 못했습니다. 연결을 확인하고 다시 로그인해 주세요.": {
    "ko": "관리자 권한을 확인하지 못했습니다. 연결을 확인하고 다시 로그인해 주세요.",
    "en": "Unable to verify administrator access. Check your connection and sign in again."
  },
  "로그인 상태를 확인하지 못했습니다. 다시 시도해 주세요.": {
    "ko": "로그인 상태를 확인하지 못했습니다. 다시 시도해 주세요.",
    "en": "Unable to check sign-in status. Please retry."
  },
  "분야 이름을 1~100자로 입력해 주세요.": {
    "ko": "분야 이름을 1~100자로 입력해 주세요.",
    "en": "Enter a field name of 1–100 characters."
  },
  "이미 선택한 분야입니다.": {
    "ko": "이미 선택한 분야입니다.",
    "en": "This field is already selected."
  },
  "한 글에는 분야를 최대 16개까지 선택할 수 있습니다.": {
    "ko": "한 글에는 분야를 최대 16개까지 선택할 수 있습니다.",
    "en": "Select up to 16 fields per article."
  },
  "저장된 분야 목록을 불러오지 못했습니다. 직접 입력해서 추가할 수 있습니다.": {
    "ko": "저장된 분야 목록을 불러오지 못했습니다. 직접 입력해서 추가할 수 있습니다.",
    "en": "Unable to load saved fields. You can still enter a new field."
  },
  "스패닝트리는 서울과학고등학교 수학 동아리입니다. 대학수학을 공부하며 강연·포럼·교류 활동을 진행합니다.": {
    "ko": "스패닝트리는 서울과학고등학교 수학 동아리입니다. 대학수학을 공부하며 강연·포럼·교류 활동을 진행합니다.",
    "en": "Spanning Tree is the mathematics club at Seoul Science High School. We study university mathematics and hold lectures, forums, and exchanges."
  },
  "서울과학고등학교 수학 동아리": {
    "ko": "서울과학고등학교 수학 동아리",
    "en": "Mathematics club at Seoul Science High School"
  },
  "스패닝트리": {
    "ko": "스패닝트리",
    "en": "Spanning Tree"
  },
  "대학수학 학습": {
    "ko": "대학수학 학습",
    "en": "University mathematics"
  },
  "해석학·대수학·위상수학·이산수학 등을 공부합니다.": {
    "ko": "해석학·대수학·위상수학·이산수학 등을 공부합니다.",
    "en": "We study analysis, algebra, topology, discrete mathematics, and more."
  },
  "강연과 포럼": {
    "ko": "강연과 포럼",
    "en": "Lectures and forums"
  },
  "부원들의 발표와 강연, 포럼을 진행합니다.": {
    "ko": "부원들의 발표와 강연, 포럼을 진행합니다.",
    "en": "Members present talks, lectures, and forums."
  },
  "교류 활동": {
    "ko": "교류 활동",
    "en": "Exchanges"
  },
  "다른 학교의 수학 동아리와 교류합니다.": {
    "ko": "다른 학교의 수학 동아리와 교류합니다.",
    "en": "We connect with mathematics clubs at other schools."
  },
  "자료와 출판": {
    "ko": "자료와 출판",
    "en": "Resources and publications"
  },
  "강의 노트와 수학 자료, 출판물을 정리합니다.": {
    "ko": "강의 노트와 수학 자료, 출판물을 정리합니다.",
    "en": "We organize lecture notes, mathematics resources, and publications."
  },
  "강연, 포럼, 교류 및 프로젝트 기록": {
    "ko": "강연, 포럼, 교류 및 프로젝트 기록",
    "en": "Lectures, forums, exchanges, and projects"
  },
  "강의 노트, 문제 모음, 발표 자료": {
    "ko": "강의 노트, 문제 모음, 발표 자료",
    "en": "Lecture notes, problem sets, and presentations"
  },
  "책, 노트, 보고서 등 동아리 출판물": {
    "ko": "책, 노트, 보고서 등 동아리 출판물",
    "en": "Club books, notes, reports, and more"
  },
  "나무가 있는 풍경을 표현한 추상 이미지": {
    "ko": "나무가 있는 풍경을 표현한 추상 이미지",
    "en": "Abstract landscape with trees"
  },
  "홈페이지 편집": {
    "ko": "홈페이지 편집",
    "en": "Edit homepage"
  },
  "홈페이지 제목": {
    "ko": "홈페이지 제목",
    "en": "Homepage title"
  },
  "소개 문구": {
    "ko": "소개 문구",
    "en": "Introduction"
  },
  "홈페이지 소개 영역 폰트": {
    "ko": "홈페이지 소개 영역 폰트",
    "en": "Homepage introduction font"
  },
  "초안 저장과 미리보기는 공개 사이트를 바꾸지 않습니다. 게시 버튼을 눌러야 모든 방문자에게 적용됩니다.": {
    "ko": "초안 저장과 미리보기는 공개 사이트를 바꾸지 않습니다. 게시 버튼을 눌러야 모든 방문자에게 적용됩니다.",
    "en": "Saving a draft and previewing do not change the public site. Publish to apply changes for all visitors."
  },
  "홈페이지 설정을 불러오는 중입니다.": {
    "ko": "홈페이지 설정을 불러오는 중입니다.",
    "en": "Loading homepage settings."
  },
  "한 언어를 비워 두면 다른 언어의 원문을 표시합니다. 제목과 소개는 각각 한 언어 이상 입력해 주세요.": {
    "ko": "한 언어를 비워 두면 다른 언어의 원문을 표시합니다. 제목과 소개는 각각 한 언어 이상 입력해 주세요.",
    "en": "An empty translation falls back to the other language. Provide a title and introduction in at least one language."
  },
  "적용 범위: 홈페이지 상단 제목과 소개 문구. 메뉴·게시글 본문·다른 페이지의 폰트는 유지됩니다.": {
    "ko": "적용 범위: 홈페이지 상단 제목과 소개 문구. 메뉴·게시글 본문·다른 페이지의 폰트는 유지됩니다.",
    "en": "Applies to the title and introduction at the top of the homepage. Menus, article bodies, and other pages keep their fonts."
  },
  "초안 저장": {
    "ko": "초안 저장",
    "en": "Save draft"
  },
  "저장하지 않은 변경 취소": {
    "ko": "저장하지 않은 변경 취소",
    "en": "Discard unsaved changes"
  },
  "기본값으로 복원": {
    "ko": "기본값으로 복원",
    "en": "Restore defaults"
  },
  "서버 설정 다시 불러오기": {
    "ko": "서버 설정 다시 불러오기",
    "en": "Reload server settings"
  },
  "기본값 복원도 게시 전까지는 실제 사이트에 반영되지 않습니다.": {
    "ko": "기본값 복원도 게시 전까지는 실제 사이트에 반영되지 않습니다.",
    "en": "Restored defaults do not affect the public site until published."
  },
  "홈페이지 미리보기": {
    "ko": "홈페이지 미리보기",
    "en": "Homepage preview"
  },
  "모바일": {
    "ko": "모바일",
    "en": "Mobile"
  },
  "미리보기의 언어와 화면 크기는 이 편집 화면에만 적용됩니다.": {
    "ko": "미리보기의 언어와 화면 크기는 이 편집 화면에만 적용됩니다.",
    "en": "Preview language and screen size apply only to this editor."
  },
  "미리보기를 확인했습니다.": {
    "ko": "미리보기를 확인했습니다.",
    "en": "I have checked the preview."
  },
  "홈페이지 게시": {
    "ko": "홈페이지 게시",
    "en": "Publish homepage"
  },
  "이 홈페이지 설정을 모든 방문자에게 게시하시겠습니까?": {
    "ko": "이 홈페이지 설정을 모든 방문자에게 게시하시겠습니까?",
    "en": "Publish these homepage settings for all visitors?"
  },
  "저장하지 않은 홈페이지 변경사항을 버리시겠습니까?": {
    "ko": "저장하지 않은 홈페이지 변경사항을 버리시겠습니까?",
    "en": "Discard unsaved homepage changes?"
  },
  "홈페이지 설정을 게시했습니다.": {
    "ko": "홈페이지 설정을 게시했습니다.",
    "en": "Homepage settings published."
  },
  "초안을 저장했습니다. 공개 홈페이지는 바뀌지 않았습니다.": {
    "ko": "초안을 저장했습니다. 공개 홈페이지는 바뀌지 않았습니다.",
    "en": "Draft saved. The public homepage is unchanged."
  },
  "{count}개 결과": {
    "ko": "{count}개 결과",
    "en": "{count} results"
  },
  "{count}기": {
    "ko": "{count}기",
    "en": "Cohort {count}"
  },
  "{count}명": {
    "ko": "{count}명",
    "en": "{count} members"
  },
  "{name} 님을 명단에서 삭제했습니다.": {
    "ko": "{name} 님을 명단에서 삭제했습니다.",
    "en": "Removed {name} from the member list."
  },
  "{generation}기 {name} 님을 명단에서 삭제할까요?": {
    "ko": "{generation}기 {name} 님을 명단에서 삭제할까요?",
    "en": "Remove {name} from cohort {generation}?"
  },
  "{generation}기 {name} 수정": {
    "ko": "{generation}기 {name} 수정",
    "en": "Edit {name}, cohort {generation}"
  },
  "{generation}기 {name} 삭제": {
    "ko": "{generation}기 {name} 삭제",
    "en": "Delete {name}, cohort {generation}"
  },
  "총 {count}건 · 비공개 자료 포함": {
    "ko": "총 {count}건 · 비공개 자료 포함",
    "en": "{count} records · Including drafts"
  },
  "새 {section} 작성": {
    "ko": "새 {section} 작성",
    "en": "Create {section}"
  },
  "← {section} 목록": {
    "ko": "← {section} 목록",
    "en": "← {section} list"
  },
  "올바른 홈페이지 설정을 선택해 주세요.": {
    "ko": "올바른 홈페이지 설정을 선택해 주세요.",
    "en": "Choose valid homepage settings."
  },
  "제목은 한 언어 이상, 언어별 160자 이내로 입력해 주세요.": {
    "ko": "제목은 한 언어 이상, 언어별 160자 이내로 입력해 주세요.",
    "en": "Enter a title in at least one language, up to 160 characters per language."
  },
  "소개는 한 언어 이상, 언어별 3000자 이내로 입력해 주세요.": {
    "ko": "소개는 한 언어 이상, 언어별 3000자 이내로 입력해 주세요.",
    "en": "Enter an introduction in at least one language, up to 3,000 characters per language."
  },
  "다른 관리자가 설정을 변경했습니다. 입력 내용을 복사해 두고 다시 불러와 주세요.": {
    "ko": "다른 관리자가 설정을 변경했습니다. 입력 내용을 복사해 두고 다시 불러와 주세요.",
    "en": "Another administrator changed these settings. Copy your input before reloading."
  },
  "현재 공개 사이트는 샘플 자료를 표시하고 있습니다. 여기서 저장한 자료는 서버에 저장되며, 공개 사이트를 실제 자료 모드로 전환한 뒤 표시됩니다.": {
    "ko": "현재 공개 사이트는 샘플 자료를 표시하고 있습니다. 여기서 저장한 자료는 서버에 저장되며, 공개 사이트를 실제 자료 모드로 전환한 뒤 표시됩니다.",
    "en": "The public site is showing sample content. Your records are saved to the server and will appear when the public site uses live data."
  },
  "검색 자료를 불러오지 못했습니다": {
    "ko": "검색 자료를 불러오지 못했습니다",
    "en": "Unable to load search records"
  },
  "자료를 불러오는 중입니다": {
    "ko": "자료를 불러오는 중입니다",
    "en": "Loading records"
  },
  "검색 결과가 없습니다": {
    "ko": "검색 결과가 없습니다",
    "en": "No results"
  },
  "글 미리보기": {
    "ko": "글 미리보기",
    "en": "Article preview"
  },
  "출판물 유형": {
    "ko": "출판물 유형",
    "en": "Publication type"
  },
  "저자": {
    "ko": "저자",
    "en": "Authors"
  },
  "출판물 소개": {
    "ko": "출판물 소개",
    "en": "Publication introduction"
  },
  "작성 연도": {
    "ko": "작성 연도",
    "en": "Year written"
  },
  "발행 연도": {
    "ko": "발행 연도",
    "en": "Year published"
  },
  "올바른 연도를 입력해 주세요.": {
    "ko": "올바른 연도를 입력해 주세요.",
    "en": "Enter a valid year."
  },
  "수학 분야를 한 개 이상 선택해 주세요.": {
    "ko": "수학 분야를 한 개 이상 선택해 주세요.",
    "en": "Select at least one mathematics field."
  },
  "관리자 계정으로 다시 로그인해 주세요.": {
    "ko": "관리자 계정으로 다시 로그인해 주세요.",
    "en": "Sign in again with an administrator account."
  },
  "파일 첨부를 취소했습니다.": {
    "ko": "파일 첨부를 취소했습니다.",
    "en": "Attachment cancelled."
  },
  "파일 처리가 오래 걸리고 있습니다. 선택한 파일을 유지한 채 다시 시도해 주세요.": {
    "ko": "파일 처리가 오래 걸리고 있습니다. 선택한 파일을 유지한 채 다시 시도해 주세요.",
    "en": "File processing is taking longer than expected. Keep the selected file and retry."
  },
  "첨부 요청이 변경되었습니다. 이 글의 파일을 다시 시도해 주세요.": {
    "ko": "첨부 요청이 변경되었습니다. 이 글의 파일을 다시 시도해 주세요.",
    "en": "The attachment request changed. Retry this article’s file."
  },
  "파일을 첨부하지 못했습니다. 다시 시도해 주세요.": {
    "ko": "파일을 첨부하지 못했습니다. 다시 시도해 주세요.",
    "en": "Unable to attach the file. Please retry."
  },
  "첨부 파일 주소를 확인하지 못했습니다. 다시 시도해 주세요.": {
    "ko": "첨부 파일 주소를 확인하지 못했습니다. 다시 시도해 주세요.",
    "en": "Unable to verify the attachment URL. Please retry."
  },
  "첨부 상태를 확인하지 못했습니다.": {
    "ko": "첨부 상태를 확인하지 못했습니다.",
    "en": "Unable to check attachment status."
  },
  "글을 먼저 임시 저장한 뒤 파일을 첨부해 주세요.": {
    "ko": "글을 먼저 임시 저장한 뒤 파일을 첨부해 주세요.",
    "en": "Save the article as a draft before attaching files."
  },
  "이미지는 8MB, PDF는 20MB까지 올릴 수 있습니다.": {
    "ko": "이미지는 8MB, PDF는 20MB까지 올릴 수 있습니다.",
    "en": "Images can be up to 8MB and PDFs up to 20MB."
  },
  "취소한 첨부의 임시 파일을 정리하고 있습니다. 몇 분 뒤 다시 저장해 주세요.": {
    "ko": "취소한 첨부의 임시 파일을 정리하고 있습니다. 몇 분 뒤 다시 저장해 주세요.",
    "en": "Temporary files from a cancelled attachment are being cleaned up. Save again in a few minutes."
  },
  "이전 첨부 파일이 아직 처리 중입니다. 선택한 파일은 유지됩니다. 잠시 후 다시 저장해 주세요.": {
    "ko": "이전 첨부 파일이 아직 처리 중입니다. 선택한 파일은 유지됩니다. 잠시 후 다시 저장해 주세요.",
    "en": "A previous attachment is still processing. Your file selection is preserved. Save again shortly."
  },
  "업로드 요청이 변경되었습니다. 다시 확인해 주세요.": {
    "ko": "업로드 요청이 변경되었습니다. 다시 확인해 주세요.",
    "en": "The upload request changed. Please check again."
  },
  "JPEG·PNG·WebP 이미지 또는 PDF 파일만 올릴 수 있습니다.": {
    "ko": "JPEG·PNG·WebP 이미지 또는 PDF 파일만 올릴 수 있습니다.",
    "en": "Only JPEG, PNG, WebP images and PDFs are supported."
  },
  "즉시 실행 서버 주소가 올바르지 않습니다. 운영자에게 문의해 주세요.": {
    "ko": "즉시 실행 서버 주소가 올바르지 않습니다. 운영자에게 문의해 주세요.",
    "en": "The upload server address is invalid. Contact the site operator."
  },
  "즉시 실행 요청에 실패했습니다. 파일은 보관되어 있으며 예약 작업이 처리합니다.": {
    "ko": "즉시 실행 요청에 실패했습니다. 파일은 보관되어 있으며 예약 작업이 처리합니다.",
    "en": "Immediate processing could not start. Your file is retained for scheduled processing."
  },
  "즉시 실행 응답을 확인하지 못했습니다. 예약 작업이 계속 처리합니다.": {
    "ko": "즉시 실행 응답을 확인하지 못했습니다. 예약 작업이 계속 처리합니다.",
    "en": "Unable to verify the response. Scheduled processing will continue."
  },
  "이미 삭제된 구성원입니다. 명단을 다시 확인해 주세요.": {
    "ko": "이미 삭제된 구성원입니다. 명단을 다시 확인해 주세요.",
    "en": "This member has already been deleted. Reload the list."
  },
  "다른 관리자가 수정했습니다. 입력 내용을 확인한 뒤 수정을 취소하고 다시 열어 주세요.": {
    "ko": "다른 관리자가 수정했습니다. 입력 내용을 확인한 뒤 수정을 취소하고 다시 열어 주세요.",
    "en": "Another administrator made changes. Check your input, cancel editing, and reopen the member."
  },
  "다른 관리자가 수정했습니다. 삭제를 취소하고 최신 명단을 확인해 주세요.": {
    "ko": "다른 관리자가 수정했습니다. 삭제를 취소하고 최신 명단을 확인해 주세요.",
    "en": "Another administrator made changes. Cancel deletion and reload the member list."
  },
  "전체 페이지 콘텐츠는 Stage 2에서 이전됩니다.": {
    "ko": "전체 페이지 콘텐츠는 Stage 2에서 이전됩니다.",
    "en": "Full page content will be added in Stage 2."
  },
  "스패닝트리(Spanning Tree) | 서울과학고등학교 수학 동아리": {
    "ko": "스패닝트리(Spanning Tree) | 서울과학고등학교 수학 동아리",
    "en": "Spanning Tree | Seoul Science High School Mathematics Club"
  },
  "서울과학고등학교 수학 동아리 스패닝트리(Spanning Tree)의 활동 기록, 대학수학 강의 노트, 수학 자료와 출판물을 제공합니다.": {
    "ko": "서울과학고등학교 수학 동아리 스패닝트리(Spanning Tree)의 활동 기록, 대학수학 강의 노트, 수학 자료와 출판물을 제공합니다.",
    "en": "Activities, university mathematics lecture notes, resources, and publications from Spanning Tree, the mathematics club at Seoul Science High School."
  },
  "동아리 소개 | 스패닝트리": {
    "ko": "동아리 소개 | 스패닝트리",
    "en": "About | Spanning Tree"
  },
  "구성원 | 스패닝트리": {
    "ko": "구성원 | 스패닝트리",
    "en": "People | Spanning Tree"
  },
  "활동 기록 | 스패닝트리": {
    "ko": "활동 기록 | 스패닝트리",
    "en": "Activities | Spanning Tree"
  },
  "수학 자료 | 스패닝트리": {
    "ko": "수학 자료 | 스패닝트리",
    "en": "Mathematics | Spanning Tree"
  },
  "출판물 | 스패닝트리": {
    "ko": "출판물 | 스패닝트리",
    "en": "Publications | Spanning Tree"
  },
  "관리자 | 스패닝트리": {
    "ko": "관리자 | 스패닝트리",
    "en": "Administration | Spanning Tree"
  },
  "검색 | 스패닝트리": {
    "ko": "검색 | 스패닝트리",
    "en": "Search | Spanning Tree"
  },
  "서울과학고등학교 수학 동아리 스패닝트리를 소개합니다. 대학수학 학습, 강연과 포럼, 교류 활동 및 자료 집필을 통해 수학을 함께 공부합니다.": {
    "ko": "서울과학고등학교 수학 동아리 스패닝트리를 소개합니다. 대학수학 학습, 강연과 포럼, 교류 활동 및 자료 집필을 통해 수학을 함께 공부합니다.",
    "en": "Meet Spanning Tree, the mathematics club at Seoul Science High School. We explore mathematics through study, lectures, forums, exchanges, and writing."
  },
  "서울과학고등학교 수학 동아리 스패닝트리의 기수별 구성원을 소개합니다.": {
    "ko": "서울과학고등학교 수학 동아리 스패닝트리의 기수별 구성원을 소개합니다.",
    "en": "Meet members of Spanning Tree at Seoul Science High School, grouped by cohort."
  },
  "스패닝트리의 강연, 수학 포럼, 학교 간 교류와 프로젝트 활동 기록을 살펴보세요.": {
    "ko": "스패닝트리의 강연, 수학 포럼, 학교 간 교류와 프로젝트 활동 기록을 살펴보세요.",
    "en": "Explore Spanning Tree lectures, mathematics forums, school exchanges, and projects."
  },
  "스패닝트리 부원들이 작성한 대학수학 강의 노트, 수학 글, 문제 모음과 발표 자료를 분야별로 제공합니다.": {
    "ko": "스패닝트리 부원들이 작성한 대학수학 강의 노트, 수학 글, 문제 모음과 발표 자료를 분야별로 제공합니다.",
    "en": "University mathematics lecture notes, articles, problem sets, and presentations by Spanning Tree members."
  },
  "스패닝트리의 수학 책, 강의 노트 모음, 포럼 자료집과 보고서를 소개합니다.": {
    "ko": "스패닝트리의 수학 책, 강의 노트 모음, 포럼 자료집과 보고서를 소개합니다.",
    "en": "Explore Spanning Tree mathematics books, lecture notes, proceedings, and reports."
  },
  "No activities found": {
    "ko": "활동 기록이 없습니다",
    "en": "No activities found"
  },
  "No mathematics found": {
    "ko": "수학 자료가 없습니다",
    "en": "No mathematics found"
  },
  "No publications found": {
    "ko": "출판물이 없습니다",
    "en": "No publications found"
  },
  "Record unavailable": {
    "ko": "자료를 불러오지 못했습니다",
    "en": "Record unavailable"
  },
  "Loading record": {
    "ko": "자료를 불러오는 중입니다",
    "en": "Loading record"
  },
  "Spanning Tree members": {
    "ko": "스패닝트리 구성원",
    "en": "Spanning Tree members"
  }
}
