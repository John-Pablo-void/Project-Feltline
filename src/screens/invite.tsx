import { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import qr from 'qrcode-generator';
import { Button, Overlay, T, Tag } from '@/components/ui';
import { row, grow, center } from '@/theme';
import { displayCode, parseCode } from '@/room/protocol';

export function Invite({
  code,
  display,
  close,
}: {
  code: string;
  display: string;
  close: () => void;
}) {
  const [watch, toggle] = useState(false);
  const key = watch ? display : code;
  const [path, n] = useMemo(() => {
    const q = qr(0, 'M');
    q.addData('FL' + (watch ? 'W' : 'P') + parseCode(key).code, 'Alphanumeric');
    q.make();
    let path = '';
    const size = q.getModuleCount();
    for (let i = 0; i < size; i++)
      for (let j = 0; j < size; j++)
        if (q.isDark(i, j)) path += 'M' + (j + 4) + ' ' + (i + 4) + 'h1v1h-1z';
    return [path, size + 8] as const;
  }, [key, watch]);
  const size = Math.max(124, Math.min(230, useWindowDimensions().height - 90));
  return (
    <Overlay>
      <View style={row}>
        <View style={{ backgroundColor: '#fff', ...center }}>
          <Svg width={size} height={size} viewBox={'0 0 ' + n + ' ' + n}>
            <Path d={path} fill="#071511" />
          </Svg>
        </View>
        <View style={{ ...grow, gap: 9 }}>
          <Tag>{watch ? 'Display code' : 'Player code'}</Tag>
          <View testID="invite-code">
            <T bold size="lead">
              {displayCode(parseCode(key).code)}
            </T>
          </View>
          <T size="small">
            {watch
              ? 'Read-only table. Share only this code with spectators.'
              : 'Players can join or request their saved seat.'}
          </T>
          <Button label={watch ? 'Player code' : 'Display code'} small on={() => toggle(!watch)} />
          <Button primary label="Done" small on={close} />
        </View>
      </View>
    </Overlay>
  );
}
