import type { VisualEffectRegistration, VisualRegion } from '@active-book/types';

import type { HostVisualEffectDefinition } from '@controllers/visualEffects';

import { fillRegion } from '@controllers/visualEffects/utils/declarations';

import type { Settings } from './@types';

import { ToolbarDemo } from './ToolbarDemo';

import { AdvancingDarkness } from './AdvancingDarkness';

import { ContinuousBall } from './ContinuousBall';

import { Darkness } from './Darkness';
import { Smoke } from './Smoke';
import { FrameDemo } from './FrameDemo';
import { Through } from './Through';
import { Collapse } from './Collapse';
import { SingleScene } from './SingleScene';
import { FeedbackProbe } from './FeedbackProbe';
import { ViewportTelemetry } from './ViewportTelemetry';

type RegistrationPlacement = {
  id: string;
  definitionId: string;
  region: VisualRegion;
};

const createRegistration = (settings: Settings, {
  id,
  definitionId,
  region,
}: RegistrationPlacement): VisualEffectRegistration => {
  const params = {
    duration: settings.duration,
    intensity: settings.intensity,
    opacity: settings.opacity,
    speed: settings.speed,
    color: settings.color,
    direction: settings.direction,
    composition: settings.composition,
    originX: settings.originX,
    originY: settings.originY,
    frameAnchor: settings.frameAnchor,
    framePreset: settings.framePreset,
    offsetX: settings.offsetX,
  };
  const placement = fillRegion(region);
  let visibility: VisualEffectRegistration['effect']['visibility'] = {};

  if (['storyViewportFrame', 'toolbarFrame'].includes(region)) {
    visibility = { sides: [
      'top',
      'right',
      'bottom',
      'left',
    ] };
  }

  let plane: VisualEffectRegistration['effect']['depth']['plane'] = 'aboveStoryControls';

  if ([
    'lab.edges',
    'lab.under-curtain',
    'lab.single',
  ].includes(definitionId)) {
    plane = 'background';
  }

  const effect: VisualEffectRegistration['effect'] = {
    id,
    definitionId,
    params,
    placement,
    visibility,
    depth: {
      plane,
      order: 0,
    },
  };

  return {
    effect,
    lifetime: { type: 'range', range: [{ from: 1, to: 2 }, { from: 4, to: 4 }] },
  };
};

export const definitionsFor = (): HostVisualEffectDefinition[] => {
  const definitions: HostVisualEffectDefinition[] = [
    {
      id: 'lab.toolbar',
      defaultParams: {},
      Renderer: ToolbarDemo,
    },
    {
      id: 'lab.ball',
      defaultParams: {},
      Renderer: ContinuousBall,
    },
    {
      id: 'lab.advancing',
      defaultParams: {},
      Renderer: AdvancingDarkness,
    },
    {
      id: 'lab.under-curtain',
      defaultParams: {},
      Renderer: Darkness,
    },
    {
      id: 'lab.telemetry',
      defaultParams: {},
      Renderer: ViewportTelemetry,
      systemFeedback: true,
    },
    {
      id: 'lab.feedback',
      defaultParams: {},
      Renderer: FeedbackProbe,
      systemFeedback: true,
    },
    {
      id: 'lab.frame',
      defaultParams: {},
      Renderer: FrameDemo,
    },
    {
      id: 'lab.dark',
      defaultParams: {},
      Renderer: Darkness,
    },
    {
      id: 'lab.edges',
      defaultParams: {},
      Renderer: Darkness,
    },
    {
      id: 'lab.smoke',
      defaultParams: {},
      Renderer: Smoke,
    },
    {
      id: 'lab.through',
      defaultParams: {},
      Renderer: Through,
    },
    {
      id: 'lab.curtain',
      defaultParams: {},
      Renderer: Darkness,
    },
    {
      id: 'lab.collapse',
      defaultParams: {},
      Renderer: Collapse,
    },
    {
      id: 'lab.single',
      defaultParams: {},
      Renderer: SingleScene,
    },
  ];

  return definitions;
};

const createFrameRegistration = (settings: Settings): VisualEffectRegistration => {
  const frame = createRegistration(settings, {
    id: 'frame',
    definitionId: 'lab.frame',
    region: settings.region,
  });
  frame.effect.depth.plane = settings.plane;

  let visibility: VisualEffectRegistration['effect']['visibility'] = {};

  if (settings.mask) {
    visibility = {
      sides: [
        'top',
        'right',
        'bottom',
        'left',
      ], frameWidth: { value: 45, unit: 'px' },
    };
  }

  frame.effect.visibility = visibility;

  return frame;
};

const createSceneRegistrations = (settings: Settings): VisualEffectRegistration[] => {
  const curtain = createRegistration(
    settings,
    {
      id: 'curtain',
      definitionId: 'lab.under-curtain',
      region: 'application',
    },
  );
  curtain.effect.params = {
    ...curtain.effect.params,
    direction: 'grow',
    intensity: 1,
  };
  const collapse = createRegistration(
    settings,
    {
      id: 'collapse',
      definitionId: 'lab.collapse',
      region: 'storyViewport',
    },
  );
  const reveal = createRegistration(settings, {
    id: 'reveal',
    definitionId: 'lab.curtain',
    region: 'application',
  });
  reveal.effect.params = {
    ...reveal.effect.params,
    direction: 'reveal',
    intensity: 1,
  };
  reveal.effect.depth.order = 1;

  if (settings.demo === 'collapse') {
    return [
      curtain,
      collapse,
      reveal,
      createRegistration(settings, {
        id: 'telemetry',
        definitionId: 'lab.telemetry',
        region: 'application',
      }),
    ];
  }

  const narrative = createRegistration(
    settings,
    {
      id: 'narrative-dark',
      definitionId: 'lab.dark',
      region: 'narrativeFrame',
    },
  );
  narrative.effect.params = {
    ...narrative.effect.params,
    direction: 'grow',
    intensity: 1,
  };

  return [
    narrative,
    curtain,
    collapse,
    reveal,
    createRegistration(settings, {
      id: 'telemetry',
      definitionId: 'lab.telemetry',
      region: 'application',
    }),
  ];
};

export const registrationsFor = (settings: Settings): VisualEffectRegistration[] => {
  if (settings.demo === 'toolbar') {
    const frame = createRegistration(
      settings,
      {
        id: 'toolbar-frame',
        definitionId: 'lab.toolbar',
        region: 'toolbarFrame',
      },
    );
    const content = createRegistration(
      settings,
      {
        id: 'toolbar-content',
        definitionId: 'lab.toolbar',
        region: 'toolbar',
      },
    );
    frame.effect.depth.plane = 'aboveNarrative';
    content.effect.depth.plane = settings.plane;
    content.effect.visibility = {};

    return [frame, content];
  }

  if (settings.demo === 'advancing') {
    return [
      createRegistration(settings, {
        id: 'advancing',
        definitionId: 'lab.advancing',
        region: 'application',
      }),
    ];
  }

  if (settings.demo === 'ball') {
    const rangeBall = createRegistration(
      settings,
      {
        id: 'range-ball',
        definitionId: 'lab.ball',
        region: 'narrativeFrame',
      },
    );
    const pageBall = createRegistration(
      settings,
      {
        id: 'page-ball',
        definitionId: 'lab.ball',
        region: 'narrativeFrame',
      },
    );
    pageBall.lifetime = { type: 'page', page: 1 };

    return [rangeBall, pageBall];
  }

  if (settings.demo === 'frame') {
    return [createFrameRegistration(settings)];
  }

  if (settings.demo === 'darkness') {
    return [
      createRegistration(settings, {
        id: 'darkness',
        definitionId: 'lab.dark',
        region: settings.region,
      }),
    ];
  }

  if (settings.demo === 'edges') {
    const edge = createRegistration(settings, {
      id: 'edges',
      definitionId: 'lab.edges',
      region: 'application',
    });
    edge.effect.params = {
      ...edge.effect.params,
      edges: true,
      intensity: 1,
    };

    return [edge];
  }

  if (settings.demo === 'smoke') {
    const smoke = createRegistration(settings, {
      id: 'smoke',
      definitionId: 'lab.smoke',
      region: settings.region,
    });

    return [smoke];
  }

  if (settings.demo === 'through') {
    if (settings.composition === 'single') {
      return [
        createRegistration(settings, {
          id: 'through',
          definitionId: 'lab.through',
          region: settings.region,
        }),
      ];
    }

    return [
      createRegistration(settings, {
        id: 'through-narrative',
        definitionId: 'lab.through',
        region: 'narrativeFrame',
      }),
      createRegistration(settings, {
        id: 'through-viewport',
        definitionId: 'lab.through',
        region: 'storyViewport',
      }),
      createRegistration(settings, {
        id: 'through-application',
        definitionId: 'lab.through',
        region: settings.region,
      }),
    ];
  }

  if (settings.demo === 'single') {
    return [
      createRegistration(settings, {
        id: 'single',
        definitionId: 'lab.single',
        region: 'application',
      }),
      createRegistration(settings, {
        id: 'telemetry',
        definitionId: 'lab.telemetry',
        region: 'application',
      }),
    ];
  }

  return createSceneRegistrations(settings);
};
