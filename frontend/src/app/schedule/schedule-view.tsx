"use client";

import { useState, useTransition } from "react";
import { AppShell } from "@/components/app-shell";
import {
  MAX_SCENE_TAGS,
  PRIORITY_LABELS,
  type PlannerData,
  type Priority,
  type Schedule,
  type ScheduleInput,
  type TagOption,
  type Task,
  type TaskInput,
} from "@/lib/planner-types";
import { calendarDays, formatLongDate, formatShortDate, todayJst } from "@/lib/dates";
import {
  deleteSchedule,
  deleteTask,
  saveSchedule,
  saveTask,
  setTaskDone,
  type PlannerResult,
} from "@/lib/planner-actions";

const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];

type EventForm = ScheduleInput & { id: number | null };
type TaskForm = TaskInput & { id: number | null };

function sortSchedules(items: Schedule[]) {
  return [...items].sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

function sortTasks(items: Task[]) {
  return [...items].sort(
    (a, b) => Number(a.done) - Number(b.done) || (a.due ?? "9999").localeCompare(b.due ?? "9999"),
  );
}

// 場面（授業・面接など）を選ぶチップ。コーデ提案の点数に使う
function ScenePicker({
  sceneTags,
  value,
  onChange,
}: {
  sceneTags: TagOption[];
  value: number[];
  onChange: (next: number[]) => void;
}) {
  if (sceneTags.length === 0) {
    return <span className="small muted">場面を読み込めませんでした（バックエンドが起動しているか確認してください）</span>;
  }
  return (
    <div className="scene-picker" role="group" aria-label="場面">
      {sceneTags.map((tag) => {
        const selected = value.includes(tag.id);
        return (
          <button
            key={tag.id}
            type="button"
            className={`chip${selected ? " active" : ""}`}
            aria-pressed={selected}
            disabled={!selected && value.length >= MAX_SCENE_TAGS}
            onClick={() => onChange(selected ? value.filter((id) => id !== tag.id) : [...value, tag.id])}
          >
            {tag.name}
          </button>
        );
      })}
    </div>
  );
}

export function ScheduleView({
  initialData,
  loadError,
  sceneTags,
}: {
  initialData: PlannerData;
  loadError: string;
  sceneTags: TagOption[];
}) {
  const today = todayJst();
  const [data, setData] = useState(initialData);
  const [error, setError] = useState(loadError);
  const [pending, startTransition] = useTransition();

  const [cursor, setCursor] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 }));
  const [selectedDate, setSelectedDate] = useState(today);

  const [eventForm, setEventForm] = useState<EventForm | null>(null);
  const [eventMessage, setEventMessage] = useState("");
  const [taskForm, setTaskForm] = useState<TaskForm | null>(null);
  const [taskMessage, setTaskMessage] = useState("");

  const schedules = sortSchedules(data.schedules);
  const tasks = sortTasks(data.tasks);
  const doneCount = data.tasks.filter((task) => task.done).length;
  const sceneNames = (ids: number[]) =>
    ids.map((id) => sceneTags.find((tag) => tag.id === id)?.name).filter(Boolean).join("・");

  // Server Action を呼び、成功したら最新のデータで表示を更新する
  function apply(action: () => Promise<PlannerResult>, onDone?: () => void, setMessage = setError) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setData(result.data);
      setError("");
      onDone?.();
    });
  }

  // --- 予定 ---
  function openEventForm(item?: Schedule, date = today) {
    setEventMessage("");
    setEventForm(
      item
        ? {
            id: item.id,
            title: item.title,
            date: item.date,
            time: item.time ?? "",
            endDate: item.endDate,
            endTime: item.endTime,
            location: item.location,
            memo: item.memo,
            sceneTagIds: item.sceneTagIds,
          }
        : { id: null, title: "", date, time: "09:00", endDate: "", endTime: "", location: "", memo: "", sceneTagIds: [] },
    );
  }

  function submitEvent() {
    if (!eventForm) return;
    if (!eventForm.title.trim()) {
      setEventMessage("予定名を入力してください。");
      return;
    }
    const { id, ...input } = eventForm;
    apply(() => saveSchedule(id, input), () => {
      selectDate(input.date);
      setEventForm(null);
    }, setEventMessage);
  }

  function removeEvent(item: Schedule) {
    if (!confirm(`「${item.title}」を削除しますか？`)) return;
    apply(() => deleteSchedule(item.id));
  }

  // --- タスク ---
  function openTaskForm(item?: Task) {
    setTaskMessage("");
    setTaskForm(
      item
        ? { id: item.id, title: item.title, due: item.due ?? "", priority: item.priority, scheduleId: item.scheduleId, memo: item.memo, sceneTagIds: item.sceneTagIds }
        : { id: null, title: "", due: "", priority: "normal", scheduleId: null, memo: "", sceneTagIds: [] },
    );
  }

  function submitTask() {
    if (!taskForm) return;
    if (!taskForm.title.trim()) {
      setTaskMessage("タスク名を入力してください。");
      return;
    }
    const { id, ...input } = taskForm;
    apply(() => saveTask(id, input), () => setTaskForm(null), setTaskMessage);
  }

  function removeTask(item: Task) {
    if (!confirm(`「${item.title}」を削除しますか？`)) return;
    apply(() => deleteTask(item.id));
  }

  // --- カレンダー ---
  function moveMonth(diff: number) {
    setCursor(({ year, month }) => {
      const next = new Date(Date.UTC(year, month + diff, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  }

  function selectDate(date: string) {
    setSelectedDate(date);
    setCursor({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) - 1 });
  }

  const selectedEvents = schedules.filter((item) => item.date === selectedDate);

  const eventRow = (item: Schedule) => (
    <div key={item.id} className="dynamic-row">
      <div className="dynamic-time">{item.time ?? "終日"}</div>
      <div className="dynamic-main">
        <strong>{item.title}</strong>
        <small>{[formatShortDate(item.date), item.location, item.endDate ? `終了：${item.endDate} ${item.endTime}` : "", sceneNames(item.sceneTagIds), item.memo].filter(Boolean).join(" ・ ")}</small>
      </div>
      <div className="row-actions">
        <button type="button" className="mini-action" onClick={() => openEventForm(item)} disabled={pending}>
          編集
        </button>
        <button type="button" className="mini-action" onClick={() => removeEvent(item)} disabled={pending}>
          削除
        </button>
      </div>
    </div>
  );

  return (
    <AppShell eyebrow="SCHEDULE / PLAN YOUR DAY" title="予定・タスク" subtitle="予定を整理して、毎日に少しの余裕を。">
      {error && (
        <p className="status-message" role="alert">
          {error}
        </p>
      )}

      <div className="stat-row">
        <div className="stat">
          <span>登録した予定</span>
          <strong>{data.schedules.length}</strong>
          <small>SCHEDULES</small>
        </div>
        <div className="stat">
          <span>タスク</span>
          <strong>{data.tasks.length}</strong>
          <small>TASKS</small>
        </div>
        <div className="stat">
          <span>完了したタスク</span>
          <strong>{doneCount}</strong>
          <small>COMPLETED</small>
          <div className="progress-line">
            <i style={{ width: `${data.tasks.length ? (doneCount / data.tasks.length) * 100 : 0}%` }} />
          </div>
        </div>
      </div>

      <div className="section-title">
        <div>
          <h2>スケジュール</h2>
          <p>予定を追加・編集して、一日の流れを管理できます。</p>
        </div>
        <button type="button" className="chip active" onClick={() => openEventForm()}>
          ＋ 予定を追加
        </button>
      </div>

      <div className="calendar-layout">
        <section className="card calendar-card">
          <div className="calendar-top">
            <button type="button" className="chip" aria-label="前の月" onClick={() => moveMonth(-1)}>
              ‹
            </button>
            <h2>
              {cursor.year}年 {cursor.month + 1}月
            </h2>
            <button type="button" className="chip" aria-label="次の月" onClick={() => moveMonth(1)}>
              ›
            </button>
          </div>
          <div className="calendar-grid" aria-label="カレンダー">
            {WEEKDAYS.map((day) => (
              <div key={day} className="day-head">
                {day}
              </div>
            ))}
            {calendarDays(cursor.year, cursor.month).map(({ date, inMonth }) => {
              const count = schedules.filter((item) => item.date === date).length;
              const classes = ["day-cell", !inMonth && "dim", date === today && "today", date === selectedDate && "selected"];
              return (
                <button
                  key={date}
                  type="button"
                  className={classes.filter(Boolean).join(" ")}
                  aria-pressed={date === selectedDate}
                  aria-label={`${formatLongDate(date)}${count ? `、予定 ${count}件` : ""}`}
                  onClick={() => selectDate(date)}
                >
                  <span>{Number(date.slice(8))}</span>
                  {count > 0 && <span className="event-count">予定 {count}件</span>}
                </button>
              );
            })}
          </div>
          <div className="divider" />
          <div className="small muted">日付をタップすると、その日の予定を確認できます。</div>
        </section>

        <section className="card calendar-card">
          <div className="card-head">
            <h2>
              <span>◷</span> {formatLongDate(selectedDate)} の予定
            </h2>
          </div>
          <div className="dynamic-list">
            {selectedEvents.length ? (
              selectedEvents.map(eventRow)
            ) : (
              <div className="dynamic-empty">この日の予定はありません。</div>
            )}
          </div>
          <button
            type="button"
            className="chip active"
            style={{ marginTop: 14 }}
            onClick={() => openEventForm(undefined, selectedDate)}
          >
            ＋ この日に予定を追加
          </button>
        </section>
      </div>

      {eventForm && (
        <section className="card entry-form" style={{ marginTop: 20 }}>
          <div className="card-head">
            <h2>予定の情報を入力</h2>
          </div>
          <div className="form-grid">
            <div className="form-field form-field-wide">
              <label htmlFor="eventTitle">予定名</label>
              <input
                id="eventTitle"
                type="text"
                maxLength={100}
                placeholder="例：大学の授業"
                value={eventForm.title}
                onChange={(event) => setEventForm({ ...eventForm, title: event.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="eventDate">日付</label>
              <input
                id="eventDate"
                type="date"
                value={eventForm.date}
                onChange={(event) => setEventForm({ ...eventForm, date: event.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="eventTime">開始時刻（空欄なら終日）</label>
              <input
                id="eventTime"
                type="time"
                value={eventForm.time}
                onChange={(event) => setEventForm({ ...eventForm, time: event.target.value })}
              />
            </div>
            <div className="form-field form-field-wide">
              <label htmlFor="eventLocation">場所（任意）</label>
              <input id="eventLocation" maxLength={100} value={eventForm.location}
                onChange={(event) => setEventForm({ ...eventForm, location: event.target.value })} />
            </div>
            <div className="form-field">
              <label htmlFor="eventEndDate">終了日（任意）</label>
              <input id="eventEndDate" type="date" value={eventForm.endDate}
                onChange={(event) => setEventForm({ ...eventForm, endDate: event.target.value })} />
            </div>
            <div className="form-field">
              <label htmlFor="eventEndTime">終了時刻（任意）</label>
              <input id="eventEndTime" type="time" value={eventForm.endTime}
                onChange={(event) => setEventForm({ ...eventForm, endTime: event.target.value })} />
            </div>
            <div className="form-field form-field-wide">
              <label htmlFor="eventNote">メモ（任意）</label>
              <input
                id="eventNote"
                type="text"
                maxLength={1000}
                placeholder="場所や持ち物など"
                value={eventForm.memo}
                onChange={(event) => setEventForm({ ...eventForm, memo: event.target.value })}
              />
            </div>
            <div className="form-field form-field-wide">
              <span className="field-label">場面（コーデ提案に使います。{MAX_SCENE_TAGS}つまで）</span>
              <ScenePicker
                sceneTags={sceneTags}
                value={eventForm.sceneTagIds}
                onChange={(sceneTagIds) => setEventForm({ ...eventForm, sceneTagIds })}
              />
            </div>
            <div className="form-field form-field-wide form-actions">
              <button type="button" className="chip active" onClick={submitEvent} disabled={pending}>
                {eventForm.id === null ? "予定を保存" : "変更を保存"}
              </button>
              <button type="button" className="chip" onClick={() => setEventForm(null)}>
                キャンセル
              </button>
              <span className="small muted" role="status">
                {pending ? "保存中…" : eventMessage}
              </span>
            </div>
          </div>
        </section>
      )}

      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-head">
          <h2>
            <span>◷</span> 登録した予定
          </h2>
        </div>
        <div className="dynamic-list">
          {schedules.length ? (
            schedules.map(eventRow)
          ) : (
            <div className="dynamic-empty">予定はまだありません。「＋ 予定を追加」から登録できます。</div>
          )}
        </div>
      </section>

      <div className="section-title">
        <div>
          <h2>タスク</h2>
          <p>完了チェック・編集・削除ができます。</p>
        </div>
        <button type="button" className="chip active" onClick={() => openTaskForm()}>
          ＋ タスクを追加
        </button>
      </div>

      {taskForm && (
        <section className="card entry-form">
          <div className="card-head">
            <h2>タスクの情報を入力</h2>
          </div>
          <div className="form-grid">
            <div className="form-field form-field-wide">
              <label htmlFor="taskTitle">タスク名</label>
              <input
                id="taskTitle"
                type="text"
                maxLength={100}
                placeholder="例：レポートを提出する"
                value={taskForm.title}
                onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="taskDue">期限（任意）</label>
              <input
                id="taskDue"
                type="date"
                value={taskForm.due}
                onChange={(event) => setTaskForm({ ...taskForm, due: event.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="taskPriority">優先度</label>
              <select
                id="taskPriority"
                value={taskForm.priority}
                onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value as Priority })}
              >
                <option value="normal">通常</option>
                <option value="high">高</option>
                <option value="low">低</option>
              </select>
            </div>
            <div className="form-field form-field-wide">
              <label htmlFor="taskSchedule">関連する予定（任意）</label>
              <select id="taskSchedule" value={taskForm.scheduleId ?? ""}
                onChange={(event) => setTaskForm({ ...taskForm, scheduleId: event.target.value ? Number(event.target.value) : null })}>
                <option value="">予定に関連付けない</option>
                {schedules.map((item) => <option key={item.id} value={item.id}>{item.date} {item.title}</option>)}
              </select>
            </div>
            <div className="form-field form-field-wide">
              <label htmlFor="taskMemo">メモ（任意）</label>
              <input id="taskMemo" maxLength={1000} value={taskForm.memo}
                onChange={(event) => setTaskForm({ ...taskForm, memo: event.target.value })} />
            </div>
            <div className="form-field form-field-wide">
              <span className="field-label">場面（コーデ提案に使います。{MAX_SCENE_TAGS}つまで）</span>
              <ScenePicker
                sceneTags={sceneTags}
                value={taskForm.sceneTagIds}
                onChange={(sceneTagIds) => setTaskForm({ ...taskForm, sceneTagIds })}
              />
            </div>
            <div className="form-field form-field-wide form-actions">
              <button type="button" className="chip active" onClick={submitTask} disabled={pending}>
                {taskForm.id === null ? "タスクを保存" : "変更を保存"}
              </button>
              <button type="button" className="chip" onClick={() => setTaskForm(null)}>
                キャンセル
              </button>
              <span className="small muted" role="status">
                {pending ? "保存中…" : taskMessage}
              </span>
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>
            <span>☑</span> タスクリスト
          </h2>
        </div>
        <div className="dynamic-list">
          {tasks.length ? (
            tasks.map((item) => (
              <div key={item.id} className={`dynamic-row${item.done ? " is-done" : ""}`}>
                <button
                  type="button"
                  className="task-toggle"
                  aria-pressed={item.done}
                  aria-label={item.done ? "未完了に戻す" : "完了にする"}
                  onClick={() => apply(() => setTaskDone(item.id, !item.done))}
                  disabled={pending}
                >
                  {item.done ? "✓" : ""}
                </button>
                <div className="dynamic-main">
                  <strong>{item.title}</strong>
                  <small className={item.priority === "high" ? "priority-high" : undefined}>
                    {item.due ? `期限：${formatShortDate(item.due)}` : "期限なし"} ・ 優先度：
                    {PRIORITY_LABELS[item.priority]}
                    {item.scheduleId !== null && schedules.find((schedule) => schedule.id === item.scheduleId) && ` ・ ${schedules.find((schedule) => schedule.id === item.scheduleId)?.title}`}
                    {item.memo && ` ・ ${item.memo}`}
                    {item.sceneTagIds.length > 0 && ` ・ 場面：${sceneNames(item.sceneTagIds)}`}
                  </small>
                </div>
                <div className="row-actions">
                  <button type="button" className="mini-action" onClick={() => openTaskForm(item)} disabled={pending}>
                    編集
                  </button>
                  <button type="button" className="mini-action" onClick={() => removeTask(item)} disabled={pending}>
                    削除
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="dynamic-empty">タスクはまだありません。「＋ タスクを追加」から登録できます。</div>
          )}
        </div>
      </section>
    </AppShell>
  );
}
