import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Swords, Zap } from 'lucide-react';
import { QuizState } from '../types/game';
import { playSound } from '../utils/sound';

interface QuizModalProps {
  quiz: QuizState;
  myPlayerIndex: 0 | 1;
  onAnswer: (choiceIndex: number) => void;
  onTimeout: () => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  quiz,
  myPlayerIndex,
  onAnswer,
  onTimeout,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(15);
  const onTimeoutRef = useRef(onTimeout);
  const lastTickSecondRef = useRef<number | null>(null);
  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    lastTickSecondRef.current = null;
    const startAt = Date.now();
    // Clamp against clock skew across LAN machines while keeping 15s countdown
    const rawRemaining = quiz.expiresAt - startAt;
    const durationMs = rawRemaining > 1000 && rawRemaining <= 16000 ? rawRemaining : 15000;
    const localDeadline = startAt + durationMs;
    let firedTimeout = false;

    const update = () => {
      const diff = Math.max(0, Math.ceil((localDeadline - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff >= 1 && diff <= 5 && lastTickSecondRef.current !== diff) {
        lastTickSecondRef.current = diff;
        playSound('turn-timer-tick');
      }
      if (diff <= 0 && !firedTimeout) {
        firedTimeout = true;
        onTimeoutRef.current();
      }
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [quiz.expiresAt, quiz.question.id]);

  const hasFailed = Boolean(quiz.failedPlayerIndices?.includes(myPlayerIndex));
  const canAnswer =
    !hasFailed &&
    (quiz.type === 'field_duel' || quiz.attackerPlayerIndex === myPlayerIndex);

  const title =
    quiz.type === 'field_duel'
      ? '⚔️ Speed Duel: แย่งชิง Field Zone!'
      : quiz.type === 'piercing'
        ? '🔱 ทะลวง: ตอบคำถามเพื่อยิงดาเมจส่วนเกิน!'
        : '⚡ โจมตี HP โดยตรง: ตอบคำถามคณิตศาสตร์!';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-lg ui-pixel-panel shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
            {quiz.type === 'field_duel' ? <Swords className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
            <span>{title}</span>
          </div>
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold ${
              secondsLeft <= 5 ? 'bg-rose-950 text-rose-400 animate-pulse' : 'bg-slate-800 text-amber-300'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{secondsLeft}s</span>
          </div>
        </div>

        <div className="mb-2 text-xs text-slate-300">หมวดหมู่: {quiz.question.category}</div>
        <div className="ui-pixel-input text-base sm:text-lg font-semibold text-white mb-5 whitespace-pre-wrap leading-relaxed">
          {quiz.question.question}
        </div>

        {secondsLeft === 0 ? (
          <div className="text-center py-6 text-amber-300 bg-amber-950/35 rounded-xl border border-amber-500/40 font-semibold animate-pulse">
            ⏳ หมดเวลา — กำลังรอผลจากเซิร์ฟเวอร์...
          </div>
        ) : canAnswer ? (
          <div className="grid grid-cols-2 gap-3">
            {quiz.question.choices.map((choice, idx) => (
              <button
                key={idx}
                onClick={() => {
                  playSound('menu-click');
                  onAnswer(idx);
                }}
                className="ui-pixel-btn-dark text-left font-medium transition cursor-pointer hover:brightness-125"
              >
                <span className="text-amber-300 font-bold mr-2">{['ก.', 'ข.', 'ค.', 'ง.'][idx]}</span>
                {choice}
              </button>
            ))}
          </div>
        ) : hasFailed ? (
          <div className="text-center py-6 text-rose-300 bg-rose-950/40 rounded-xl border border-rose-500/40 font-semibold">
            ❌ คุณตอบผิดแล้ว! รอคู่แข่งตอบคำถาม...
          </div>
        ) : (
          <div className="text-center py-6 text-slate-300 bg-slate-950/60 rounded-xl border border-slate-800">
            ⏳ รอคู่แข่งตอบคำถามคณิตศาสตร์...
          </div>
        )}
      </motion.div>
    </div>
  );
};
