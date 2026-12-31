import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';

interface RulebookModalProps {
  open: boolean;
  onClose: () => void;
}

const TABS = [
  { id: 'core', label: 'กติกาพื้นฐาน' },
  { id: 'field', label: 'สนามและมานา' },
  { id: 'quiz', label: 'ดวลคณิตศาสตร์' },
  { id: 'keywords', label: 'คู่มือคีย์เวิร์ด' },
] as const;

export const RulebookModal: React.FC<RulebookModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('core');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl ui-pixel-panel shadow-2xl max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-lg">
            <BookOpen className="w-5 h-5" />
            <span>คู่มือกติกา Grimoire Duel</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`py-0.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'ui-pixel-btn-active'
                  : 'ui-pixel-btn'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto text-sm text-slate-300 space-y-3 pr-1 leading-relaxed">
          {tab === 'core' && (
            <>
              <p>• <strong>พลังชีวิต (HP):</strong> เริ่มต้นฝ่ายละ 10 หน่วย ลด HP คู่แข่งให้เหลือ 0 เพื่อชนะ</p>
              <p>• <strong>การ์ดเริ่มต้น &amp; เด็ค:</strong> จั่ว 6 ใบ (สูงสุดบนมือ 10 ใบ) และจั่วเพิ่มเทิร์นละ 1 ใบ มี 3 สายหลัก (Control / Aggro / Midrange) พร้อมระบบจัดเด็คเอง (30 ใบ, ซ้ำได้สูงสุด 3 ใบต่อแบบ, ไม่ข้ามสาย)</p>
              <p>• <strong>ลำดับเฟสใน 1 เทิร์น:</strong> Main Phase 1 (ลงการ์ด/ใช้เวท) → Battle Phase (สั่งยูนิตโจมตี) → Main Phase 2 (ลงการ์ดต่อหรือใช้เวทเฉพาะ Main 2 เช่น การ์ด 3.3) → End Phase</p>
              <p>• <strong>กฎการเคลียร์ยูนิต &amp; การโจมตี:</strong> ยูนิตที่มี 0 ATK ไม่สามารถสั่งโจมตีได้ และไม่สามารถโจมตี HP คู่แข่งโดยตรงได้จนกว่ายูนิตที่ป้องกันได้ของคู่แข่งจะหมดสนาม (ยกเว้นมีคีย์เวิร์ด <em>ฉับพลัน</em> หรือยูนิตฝั่งตรงข้ามติดสถานะ <em>ห้ามป้องกัน</em>)</p>
              <p>• <strong>คลิกขวาที่การ์ด</strong> เพื่อขยายดูรายละเอียดและคำอธิบายได้ทุกเมื่อ</p>
            </>
          )}
          {tab === 'field' && (
            <>
              <p>• <strong>มานา (Mana):</strong> เริ่มต้น 1 หน่วย เพิ่มขึ้นเทิร์นละ 1 หน่วย (สูงสุด 5 หน่วย)</p>
              <p>• <strong>ช่องยูนิต:</strong> วางยูนิตได้ฝั่งละสูงสุด 3 ตัว ยูนิตที่ลงใหม่จะอยู่ในสถานะพร้อมโจมตีทันที</p>
              <p>• <strong>Field Zone:</strong> มีเพียง 1 ช่องตรงกลางสนาม ใช้ร่วมกันทั้งสองฝ่าย (เช่น <em>Library of Luna</em> ลดค่าร่ายเวทเรา -1, <em>การ์ด 1.2</em> เพิ่มค่าร่ายยูนิตศัตรู +1, <em>การ์ด 2.10</em> ให้ +1/+0, <em>H.A.R.M</em> ให้ +1/+1 ยูนิตฝ่ายเรา)</p>
              <p>• <strong>สถานะพิเศษบนสนาม:</strong> <em>แช่แข็ง</em> (ไม่ออกจากสถานะไม่พร้อมในเทิร์นถัดไป) และ <em>ห้ามป้องกัน (Rest)</em> (ป้องกันไม่ได้ในเทิร์นนี้และโจมตีไม่ได้ในเทิร์นถัดไป)</p>
            </>
          )}
          {tab === 'quiz' && (
            <>
              <p>• <strong>โจมตี HP โดยตรง:</strong> ต้องตอบคำถามคณิตศาสตร์ภายใน 15 วินาที หากตอบผิดการโจมตีจะเป็นโมฆะ</p>
              <p>• <strong>ทะลวง (Piercing):</strong> เมื่อทำลายยูนิตคู่แข่งได้ ต้องตอบคำถามเพื่อยิงดาเมจส่วนเกินเข้า HP คู่แข่ง</p>
              <p>• <strong>Speed Duel:</strong> เมื่อร่ายการ์ดพื้นที่ทับของเดิม ทั้งสองฝ่ายต้องแข่งกันตอบคำถาม ใครตอบถูกก่อนเป็นผู้ชนะ</p>
            </>
          )}
          {tab === 'keywords' && (
            <>
              <p>• <strong>สืบทอด:</strong> ได้รับบัฟ/คีย์เวิร์ดเพิ่มเมื่อมียูนิตคู่หูที่ระบุอยู่บนสนามเรา</p>
              <p>• <strong>ทะลวง:</strong> เมื่อทำลายยูนิตคู่แข่ง ตอบคำถามถูกเพื่อยิง ATK ส่วนเกินเข้า HP คู่แข่ง</p>
              <p>• <strong>ฉับพลัน:</strong> สามารถโจมตี HP คู่แข่งโดยตรงได้แม้มีมอนสเตอร์ขวางอยู่</p>
              <p>• <strong>อิไอ:</strong> เมื่อเริ่มเทิร์นหากยังอยู่ในสถานะพร้อม จะได้รับบัฟพิเศษในเทิร์นนั้น</p>
              <p>• <strong>เหนือกว่า:</strong> โจมตียูนิตคู่แข่งโดยไม่โดนโจมตีสวนกลับ</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
