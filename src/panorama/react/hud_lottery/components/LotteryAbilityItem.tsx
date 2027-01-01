import React from 'react';
import { colors } from '../colors';
import { AbilityItemType } from '../../../../common/dto/lottery';
import { abilityTooltipEvents } from '../../../utils/hovered-ability';
interface LotteryAbilityItemProps {
  level: number;
  name: string;
  type: AbilityItemType;
  pickedAbilityName: string | undefined;
}
const itemStyle = {
  width: '80px',
  flowChildren: 'down',
  margin: '16px',
};

const getBoxColor = (level: number) => {
  switch (level) {
    case 1:
      return colors.tier1;
    case 2:
      return colors.tier2;
    case 3:
      return colors.tier3;
    case 4:
      return colors.tier4;
    case 5:
      return colors.tier5;
    default:
      return colors.tier1;
  }
};

const LotteryAbilityItem: React.FC<LotteryAbilityItemProps> = ({
  level,
  name,
  type,
  pickedAbilityName,
}) => {
  // Tier5 使用彩虹色动画，不需要固定颜色的 box-shadow
  const imageStyle =
    level === 5
      ? {
          borderRadius: '5px',
        }
      : {
          boxShadow: `0 0 5px ${getBoxColor(level)}`,
          borderRadius: '5px',
        };

  const handleClick = () => {
    GameEvents.SendCustomGameEventToServer('lottery_pick_ability', {
      name,
      type,
      level,
    });
  };

  let className = 'BrightHover';

  if (pickedAbilityName === name) {
    className = 'Bright';
  } else if (pickedAbilityName) {
    className = 'Darker';
  }

  // Tier5 添加彩虹色动画类
  if (level === 5) {
    className = className ? `${className} rainbow-glow` : 'rainbow-glow';
  }

  return (
    <Panel style={itemStyle} onactivate={handleClick}>
      <DOTAAbilityImage
        key={name}
        abilityname={name}
        {...abilityTooltipEvents(name)}
        style={imageStyle}
        className={className}
      />
    </Panel>
  );
};

export default LotteryAbilityItem;
