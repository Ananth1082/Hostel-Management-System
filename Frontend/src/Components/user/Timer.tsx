import { useEffect, useState } from "react";

interface TimerValue {
  hours: number;
  minutes: number;
  seconds: number;
}

interface TimerProps {
  initialTime: TimerValue;
  setProgress: (progress: number) => void;
}

function Timer({ initialTime, setProgress }: TimerProps) {
  const { hours, minutes, seconds } = initialTime;
  const [time, setTime] = useState(initialTime);
  const [isActive, setIsActive] = useState(false);
  const initialTimeSeconds =
    hours * 3600 + minutes * 60 + seconds;

  useEffect(() => {
    setTime({ hours, minutes, seconds });
    setIsActive(initialTimeSeconds > 0);
    setProgress(0);
  }, [
    hours,
    minutes,
    seconds,
    initialTimeSeconds,
    setProgress,
  ]);

  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(() => {
      setTime((previousTime) => {
        const remainingSeconds =
          previousTime.hours * 3600 +
          previousTime.minutes * 60 +
          previousTime.seconds;
        const nextSeconds = Math.max(remainingSeconds - 1, 0);
        setProgress(
          initialTimeSeconds > 0
            ? ((initialTimeSeconds - nextSeconds) / initialTimeSeconds) * 100
            : 100
        );
        if (nextSeconds === 0) setIsActive(false);

        return {
          hours: Math.floor(nextSeconds / 3600),
          minutes: Math.floor((nextSeconds % 3600) / 60),
          seconds: nextSeconds % 60,
        };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [initialTimeSeconds, isActive, setProgress]);

  return (
    <div>
      <div className="text-4xl">
        {`${time.hours.toString().padStart(2, "0")}:${time.minutes
          .toString()
          .padStart(2, "0")}:${time.seconds.toString().padStart(2, "0")}`}
      </div>
    </div>
  );
}

export default Timer;
