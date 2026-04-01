# AutoML Platform

## Important Rules

1. **所有工具、套件、模型的選擇，必須以開源免費為原則。** 優先選擇 Apache 2.0、MIT、GPL 等明確開源授權的方案。

2. **每次修改完成後，必須列出所有異動的檔案**，格式如下：

```
新增：path/file1, path/file2
修改：path/file3
刪除：（無）
```

3. **不可以執行程式**，只能新增、修改、刪除程式碼。執行由使用者自行操作。

4. **不可以訪問或修改專案路徑以外的檔案。**

## Tech Stack

- Frontend: React 19+ / TypeScript / Vite / Tailwind CSS 3 / shadcn/ui-style components
- Backend: Python / FastAPI / SQLModel / SQLite
- ML: scikit-learn / XGBoost / LightGBM
- Storage: Parquet (datasets) / joblib (models) / ONNX (export)

## 啟動方式

```bash
# Backend
cd backend
pip install -r requirements.txt
python -m app.main          # http://localhost:8000

# Frontend
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

## 目前進度

### ✅ Phase 0 — 基礎架構（完成）
- FastAPI app、CORS、health check (`GET /api/health`)
- SQLModel + SQLite (auto create tables on startup)
- pydantic-settings 設定管理
- storage 目錄自動建立
- React + Vite + Tailwind + CSS variable theme system
- AppShell、Sidebar、Header、ThemeToggle（dark/light 模式）
- React Router + 所有頁面路由

### ✅ Phase 1 — 資料管理（完成）
- `Dataset` / `DatasetColumn` ORM 模型
- CSV 上傳 → 型別推斷 → Parquet 儲存
- API: upload, list, detail, preview, stats, update, append rows, delete rows, delete dataset
- 前端：DatasetsPage（卡片列表）、DatasetDetailPage（TanStack Table + column alias 編輯 + row 管理）

### ✅ Phase 2 — 特徵工程（完成）
- 17 種 transform（Standard/MinMax/Robust Scaler、Log/Power/Quantile Transform、Binarizer、Binning、Polynomial、OHE、Label/Target Encoding、Simple/KNN Imputation、Drop、Passthrough）
- JSON config → sklearn ColumnTransformer
- API: list transforms, CRUD pipelines, preview transform
- 前端：FeaturesPage、FeaturePipelineBuilderPage

### ✅ Phase 3 — 模型庫（完成）
- 22 個預建模型（10 分類 + 12 迴歸），含 hyperparameter JSON schema
- 自訂模型上傳：AST 靜態驗證（不執行程式碼）→ importlib 動態載入
- API: list models, detail+schema, custom upload, delete custom, filter by task
- 前端：ModelsPage（卡片 grid + 分類 tabs）

### ✅ Phase 4 — 模型訓練（完成）
- 完整 sklearn Pipeline（ColumnTransformer + estimator）
- 支援 holdout / k-fold / stratified k-fold
- 指標：分類（accuracy, precision, recall, F1, ROC AUC, log loss）；迴歸（MSE, RMSE, MAE, R²）
- 視覺化資料：Confusion Matrix、ROC Curve、Learning Curves、Feature Importance、Residual Plot
- API: start training, list/get runs, compare runs, delete run
- 前端：TrainingPage（4 步驟 wizard）、TrainingRunDetailPage（Recharts 圖表）、ComparisonPage

### ✅ Phase 5 — 模型匯出（完成）
- Joblib 下載、ONNX 轉換下載、Model Card（Markdown）
- 前端：ExportPage

### ✅ Phase 6 — Dashboard & 細節補齊（完成）
- DashboardPage 已接 API（datasets / models / training runs），顯示統計卡片、快捷操作、近期訓練記錄表格
- 補齊 UI 元件：`switch.tsx`、`checkbox.tsx`、`progress.tsx`、`scroll-area.tsx`、`separator.tsx`、`dropdown-menu.tsx`、`slider.tsx`
- TrainingPage HyperparamControl 使用原生 input[type=range] + button，不依賴 Radix slider/switch
- `@radix-ui/react-slider` 已加入 package.json

## 目錄結構

```
claude-automl-platform/
├── backend/
│   ├── requirements.txt
│   └── app/
│       ├── main.py / config.py / database.py
│       ├── models/        dataset, feature_pipeline, ml_model, training_run
│       ├── schemas/       dataset, feature, model, training
│       ├── routers/       datasets, features, models, training, export
│       ├── services/      dataset_service, training_service, export_service
│       ├── ml/            prebuilt_models, pipeline_builder, metrics, custom_loader
│       └── utils/         csv_parser, file_storage
└── frontend/
    └── src/
        ├── api/           client, datasets, features, models, training, export
        ├── components/
        │   ├── layout/    AppShell, Header, Sidebar, ThemeToggle
        │   └── ui/        badge, button, card, dialog, input, label,
        │                  select, skeleton, tabs, tooltip
        ├── pages/         Dashboard, Datasets, DatasetDetail, Features,
        │                  FeaturePipelineBuilder, Models, Training,
        │                  TrainingRunDetail, Comparison, Export
        ├── stores/        themeStore
        ├── types/         dataset, feature, model, training
        └── lib/           utils, constants
```
