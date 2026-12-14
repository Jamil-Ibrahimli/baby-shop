"use client";

import { useEffect } from "react";

/**
 * «Физика» бирок скидок — честная механика, без подгонки «как красивее».
 *
 * Модель: бирка — жёсткая пластинка длиной L, подвешенная за дырочку на упругой
 * петельке, которая держит её горизонтально (настоящая бирка на нитке висела бы
 * отвесно, и «−20%» было бы не прочитать — это единственная условность).
 * Точка подвеса едет вместе с карточкой, то есть с прокруткой.
 *
 * Что из этого следует (так и считаем):
 *  - Толкает бирку УСКОРЕНИЕ подвеса, а не скорость: при ровной прокрутке
 *    сила инерции равна нулю, как у чашки в поезде без рывков.
 *  - Начали листать вниз — страница на экране рывком пошла вверх, хвост по
 *    инерции отстаёт и уходит ВНИЗ; листаете ровно — бирка возвращается;
 *    остановились — страница тормозит, хвост по инерции взлетает ВВЕРХ и
 *    затухает несколькими качаниями.
 *  - Размах задаёт отношение ускорения к g и от длины подвеса НЕ зависит, а
 *    частота с длиной падает (√(3g/2L)). Поэтому подвес считаем длиннее самой
 *    бирки — она висит как на нитке: машет так же широко, но медленно и плавно.
 *    Короткий подвес (одна бирка, ~5 Гц) давал нужный размах, но дребезжал;
 *    тугая петелька (~10 Гц) успокаивала, но движение стало незаметным.
 *
 * Уравнение (θ — наклон, плюс = хвост вниз; a — ускорение страницы вверх по
 * экрану, то есть вторая производная scrollY):
 *   θ'' = (3 / 2L) · a · cos θ  −  ω₀² · sin θ  −  2ζω₀ · θ'
 * Первое слагаемое — сила инерции на центр масс (L/2) при моменте инерции
 * пластинки mL²/3; второе — петелька; третье — сопротивление воздуха.
 *
 * Один цикл requestAnimationFrame на страницу пишет угол в CSS-переменную
 * --tag-swing на <html>; бирки (SaleTag) только читают её. Цикл засыпает,
 * когда всё успокоилось. При «уменьшить движение» — ничего не делаем.
 */

/** CSS-пиксель = 1/96 дюйма ≈ 0,2646 мм. */
const PX_PER_METER = 96 / 0.0254;
/** Ускорение свободного падения в пикселях. */
const G = 9.81 * PX_PER_METER;
/** Длина бирки (от дырочки до хвоста), px — как на компьютере. */
const TAG_LENGTH = 52;
/**
 * Длина подвеса (нитка + бирка) в длинах бирки. Больше — медленнее и плавнее
 * качание при том же размахе.
 */
const PENDULUM_FACTOR = 4;
/** Длина маятника, px. */
const PENDULUM_LENGTH = TAG_LENGTH * PENDULUM_FACTOR;
/** Собственная частота маятника, рад/с (≈2,5 Гц). */
const OMEGA = Math.sqrt((3 * G) / (2 * PENDULUM_LENGTH));
/** Затухание (воздух + трение): одно-два плавных качания и покой, без дребезга. */
const ZETA = 0.3;
/** Шаг интегрирования, с: частота высокая, крупный шаг «взорвал» бы расчёт. */
const SUBSTEP = 1 / 960;
/** Сглаживание скорости прокрутки, с: колесо даёт её ступеньками по кадрам. */
const SMOOTH = 0.03;
/** Защита от переворота — до 90° физика не доходит, но мало ли рывок. */
const MAX_ANGLE = (80 * Math.PI) / 180;

export function SaleTagSwing() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = document.documentElement;
    let theta = 0; // рад, плюс — хвост вниз
    let omega = 0; // рад/с
    let velocity = 0; // сглаженная скорость прокрутки, px/с
    let lastY = window.scrollY;
    let lastTime = 0;
    let quietFor = 0; // сколько секунд страница стоит
    let frame = 0;

    function step(time: number) {
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 1 / 20) : 1 / 60;
      lastTime = time;

      const y = window.scrollY;
      const rawVelocity = (y - lastY) / dt;
      lastY = y;

      // Ускорение — производная сглаженной скорости (плюс — страница
      // ускоряется вверх по экрану, то есть прокрутка вниз разгоняется).
      const k = 1 - Math.exp(-dt / SMOOTH);
      const nextVelocity = velocity + (rawVelocity - velocity) * k;
      const accel = (nextVelocity - velocity) / dt;
      velocity = nextVelocity;
      quietFor = Math.abs(rawVelocity) < 1 ? quietFor + dt : 0;

      // Полунеявный Эйлер мелкими шагами: устойчив при частоте ~30 рад/с.
      for (let t = 0; t < dt; t += SUBSTEP) {
        const h = Math.min(SUBSTEP, dt - t);
        const alpha =
          (3 / (2 * PENDULUM_LENGTH)) * accel * Math.cos(theta) -
          OMEGA * OMEGA * Math.sin(theta) -
          2 * ZETA * OMEGA * omega;
        omega += alpha * h;
        theta = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, theta + omega * h));
      }
      root.style.setProperty(
        "--tag-swing",
        `${((theta * 180) / Math.PI).toFixed(2)}deg`,
      );

      const resting =
        quietFor > 0.15 && Math.abs(theta) < 0.001 && Math.abs(omega) < 0.01;
      if (resting) {
        theta = omega = velocity = 0;
        root.style.setProperty("--tag-swing", "0deg");
        frame = 0;
        lastTime = 0;
        return;
      }
      frame = requestAnimationFrame(step);
    }

    function onScroll() {
      if (frame) return; // цикл уже идёт
      // Бирок на странице нет — считать нечего, но позицию помним.
      if (!document.querySelector("[data-sale-tag]")) {
        lastY = window.scrollY;
        return;
      }
      // lastY не сбрасываем: это позиция до прокрутки, разбудившей цикл.
      frame = requestAnimationFrame(step);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      root.style.removeProperty("--tag-swing");
    };
  }, []);

  return null;
}
