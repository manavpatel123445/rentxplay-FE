"use client";

import { motion, type Variants } from "motion/react";
import { duration, spring } from "@/lib/motion";

const list: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.18 } } };
const step: Variants = { hidden: { opacity: 0, y: 16 }, shown: { opacity: 1, y: 0 } };
const punch: Variants = {
  hidden: { scale: 0.4 },
  shown: { scale: 1, transition: spring.pop },
};

/** A step number on a punched paper disc, like the hole in a rental tag. */
function Punch({ n }: { n: number }) {
  return (
    <motion.span
      aria-hidden
      variants={punch}
      className="relative z-10 grid size-11 shrink-0 place-items-center rounded-full bg-paper font-mono text-lg font-bold text-ink shadow-[inset_0_0_0_3px_var(--color-rule)] ring-4 ring-ink"
    >
      {n}
    </motion.span>
  );
}

/** A small arrowhead on the loop, pointing the way a rental goes. */
function Arrow({ className, left }: { className: string; left?: boolean }) {
  return (
    <span
      aria-hidden
      className={`absolute size-0 -translate-y-1/2 border-y-[6px] border-y-transparent ${
        left ? "border-r-[9px] border-r-paper/50" : "border-l-[9px] border-l-paper/50"
      } ${className}`}
    />
  );
}

/**
 * "How a rental loops back" as an actual loop: the three steps sit on a dashed track that runs
 * right along the top and back left along the bottom, where the item and the deposit come home.
 * Phones get the same steps on a dashed rail, ending with the way back to step 1.
 */
export function LoopSteps({ steps, caption }: { steps: { title: string; text: string }[]; caption: string }) {
  return (
    <>
      {/* Tablet and up: the loop. */}
      <div className="relative mt-12 hidden md:block">
        <motion.div
          aria-hidden
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: duration.slow }}
          className="absolute inset-x-0 top-[22px] bottom-0 rounded-full border-2 border-dashed border-paper/40"
        />
        <Arrow className="top-[23px] left-[37%]" />
        <Arrow className="top-[23px] left-[63%]" />
        <Arrow left className="bottom-0 left-[28%] translate-y-1/2" />

        <motion.ol
          className="relative grid grid-cols-3 gap-10 px-[9%] pb-20"
          variants={list}
          initial="hidden"
          whileInView="shown"
          viewport={{ once: true, margin: "0px 0px -80px 0px" }}
        >
          {steps.map((s, index) => (
            <motion.li key={s.title} variants={step} className="flex flex-col items-center text-center">
              <Punch n={index + 1} />
              <h3 className="mt-4 text-xl font-bold">{s.title}</h3>
              <p className="mt-1 text-paper/75">{s.text}</p>
            </motion.li>
          ))}
        </motion.ol>

        <p className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 bg-ink px-4 text-sm whitespace-nowrap text-paper/75">
          {caption}
        </p>
      </div>

      {/* Phones: a rail down the side, then back to the start. */}
      <motion.ol
        className="mt-8 ml-5 space-y-8 border-l-2 border-dashed border-paper/40 md:hidden"
        variants={list}
        initial="hidden"
        whileInView="shown"
        viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      >
        {steps.map((s, index) => (
          <motion.li key={s.title} variants={step} className="relative pl-9">
            <span className="absolute top-0 -left-[23px]">
              <Punch n={index + 1} />
            </span>
            <h3 className="pt-2 text-xl font-bold">{s.title}</h3>
            <p className="mt-1 text-paper/75">{s.text}</p>
          </motion.li>
        ))}
      </motion.ol>
      <p className="mt-6 flex items-center gap-2 text-sm text-paper/75 md:hidden">
        <span aria-hidden className="font-mono text-paper">
          ↺ 1
        </span>
        {caption}
      </p>
    </>
  );
}
