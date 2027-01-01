/** 痛苦魔方由脚本刷新：移除引擎刷新点，首刷与重生时间自定。 */
export class TormentorSpawner {
  private static readonly FIRST_SPAWN_TIME = 600;
  private static readonly RESPAWN_DELAY = 360;
  // 昼夜只决定刷出瞬间的位置，之后引擎会按昼夜挪动活着的魔方
  private static readonly HALF_DAY = 300;

  public static Start(): void {
    // 依次是白天、夜晚的刷新点
    const points = ['miniboss_location_1', 'miniboss_location_2'].map((name) =>
      Entities.FindByName(undefined, name)!.GetAbsOrigin(),
    );
    for (const spawner of Entities.FindAllByClassname('npc_dota_miniboss_spawner')) {
      spawner.RemoveSelf();
    }

    let current: CDOTA_BaseNPC | undefined;
    let nextSpawnTime = TormentorSpawner.FIRST_SPAWN_TIME;
    TormentorSpawner.Publish(nextSpawnTime, TormentorSpawner.FIRST_SPAWN_TIME);
    Timers.CreateTimer(1, () => {
      const time = GameRules.GetDOTATime(false, false);
      if (current) {
        if (current.IsNull() || !current.IsAlive()) {
          current = undefined;
          nextSpawnTime = time + TormentorSpawner.RESPAWN_DELAY;
          TormentorSpawner.Publish(nextSpawnTime, TormentorSpawner.RESPAWN_DELAY);
        }
      } else if (time >= nextSpawnTime) {
        const isNight = Math.floor(time / TormentorSpawner.HALF_DAY) % 2 === 1;
        current = CreateUnitByName(
          'npc_dota_miniboss',
          points[isNight ? 1 : 0],
          true,
          undefined,
          undefined,
          DotaTeam.NEUTRALS,
        );
        TormentorSpawner.Publish(0, 0);
      }
      return 1;
    });
  }

  /** 同步倒计时界面，nextSpawnTime 为 0 表示在场。 */
  private static Publish(nextSpawnTime: number, duration: number): void {
    CustomNetTables.SetTableValue('tormentor_timer', 'status', { nextSpawnTime, duration });
  }
}
