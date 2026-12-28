import { useVibration } from '@hooks/effects/vibration';

// The @components barrel re-exports WelcomeTour, which imports Segments via its components barrel.
import { Segment } from '@components/Segment';
import { P } from '@components/Typography/P';

export const Segments = () => {
  const { vibrationOn, vibrationOff } = useVibration();

  return (
    <div data-welcome-tour-id="segments">
      <Segment
        id="welcome-tour:first"
        label="Выбрать первый сегмент"
        onEnter={() => vibrationOn(1000)}
        onExit={vibrationOff}
      >
        <P>
          При выборе сегмент выделяется рамкой
        </P>
      </Segment>

      <Segment
        id="welcome-tour:second"
        label="Выбрать второй сегмент"
        onEnter={() => vibrationOn(500)}
        onExit={vibrationOff}
      >
        <P>
          Можно выбрать один сегмент за раз
        </P>
      </Segment>
    </div>
  );
};
