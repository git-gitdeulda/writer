# 영역별 파일 분리 규칙 (Area Rules)

작업 요청 시 전체 프로젝트를 탐색하지 않고, **해당 작업과 직접 관련된 파일 영역만** 확인하기 위한 기준입니다.

## 1. 왼쪽 사이드바 (Library / 폴더·시트 목록)
- **주요 파일**: `src/components/LibraryPane.tsx`
- **배치/토글 연결**: `src/App.tsx` (`LibraryPane` 렌더링 및 `leftOpen`, `mobileTab === 'library'` 상태)

## 2. 상단 툴바 (Editor Top Bar)
- **주요 파일**: `src/components/EditorTopBar.tsx`
- **상태 연결**: `src/App.tsx` (`EditorTopBar` props)

## 3. 중앙 에디터 (Markdown Editor)
- **주요 파일**: `src/components/MarkdownEditor.tsx`
- **유틸리티**: `src/utils/textStats.ts`, `src/utils/sigilExport.ts`

## 4. 오른쪽 사이드바 (Stats / 통계 패널)
- **주요 파일**: `src/components/StatsPane.tsx`
- **배치/토글 연결**: `src/App.tsx` (`rightOpen`, `mobileTab === 'stats'`)

## 5. 데이터 저장 및 Google Drive 동기화
- **로컬 DB**: `src/db.ts`
- **동기화 훅/서비스**: `src/hooks/useDriveSync.ts`, `src/services/driveSync.ts`, `src/services/googleAuth.ts`

## 6. 전역 스타일 및 레이아웃 루트
- **루트 레이아웃**: `src/App.tsx`
- **전역 CSS**: `src/index.css`
