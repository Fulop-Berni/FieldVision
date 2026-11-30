import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const nestSrc = path.join(root, 'nest-api/src');
const outDir = path.join(root, 'src/lib/server/services');

const serviceMap = {
  'activity/activity.service.ts': 'activity.ts',
  'auth/auth.service.ts': null, // hand-written
  'field/field.service.ts': 'field.ts',
  'field-geometry/field-geometry.service.ts': 'field-geometry.ts',
  'field-geometry/document-extraction.service.ts': 'document-extraction.ts',
  'operation/operation.service.ts': 'operation.ts',
  'operation-type/operation-type.service.ts': 'operation-type.ts',
  'crop-type/crop-type.service.ts': 'crop-type.ts',
  'equipment/equipment.service.ts': 'equipment.ts',
  'workers/workers.service.ts': 'workers.ts',
  'notifications/notifications.service.ts': 'notifications.ts',
  'dashboard/dashboard.service.ts': 'dashboard.ts',
  'geocoding/geocoding.service.ts': 'geocoding.ts',
  'weather/weather.service.ts': 'weather.ts',
  'app.service.ts': 'app.ts',
};

const serviceSingletonName = {
  activity: 'activityService',
  field: 'fieldService',
  'field-geometry': 'fieldGeometryService',
  'document-extraction': 'documentExtractionService',
  operation: 'operationService',
  'operation-type': 'operationTypeService',
  'crop-type': 'cropTypeService',
  equipment: 'equipmentService',
  workers: 'workersService',
  notifications: 'notificationsService',
  dashboard: 'dashboardService',
  geocoding: 'geocodingService',
  weather: 'weatherService',
  app: 'appService',
};

function basenameService(outFile) {
  return outFile.replace('.ts', '');
}

function transform(content, outFile) {
  const base = basenameService(outFile);
  const exportName = serviceSingletonName[base] ?? `${base}Service`;

  content = content.replace(/@Injectable\(\)\s*\n/g, '');
  content = content.replace(
    /import\s*\{[^}]*\}\s*from\s*'@nestjs\/common';?\s*\n/g,
    '',
  );
  content = content.replace(
    /import\s*\{[^}]*\}\s*from\s*'@nestjs\/typeorm';?\s*\n/g,
    '',
  );
  content = content.replace(
    /import\s*\{[^}]*\}\s*from\s*'@nestjs\/config';?\s*\n/g,
    '',
  );

  const excMap = [
    ['BadRequestException', 'BadRequestError'],
    ['UnauthorizedException', 'UnauthorizedError'],
    ['NotFoundException', 'NotFoundError'],
    ['ConflictException', 'ConflictError'],
    ['ForbiddenException', 'ForbiddenError'],
  ];
  const usedErrors = new Set();
  for (const [a, b] of excMap) {
    if (content.includes(a)) {
      usedErrors.add(b);
      content = content.replaceAll(a, b);
    }
  }

  const importFixes = [
    [/\.\.\/auth\/user\.entity/g, '../entities/user.entity'],
    [/\.\.\/auth\/scope/g, '../auth/scope'],
    [/\.\/user\.entity/g, '../entities/user.entity'],
    [/\.\.\/field\/field\.entity/g, '../entities/field.entity'],
    [/\.\/field\.entity/g, '../entities/field.entity'],
    [/\.\.\/field-geometry\/field-input-stereo70\.entity/g, '../entities/field-input-stereo70.entity'],
    [/\.\.\/field-geometry\/field-geometry-wgs84\.entity/g, '../entities/field-geometry-wgs84.entity'],
    [/\.\/field-input-stereo70\.entity/g, '../entities/field-input-stereo70.entity'],
    [/\.\/field-geometry-wgs84\.entity/g, '../entities/field-geometry-wgs84.entity'],
    [/\.\.\/field-geometry\/geojson\.types/g, '../entities/geojson.types'],
    [/\.\/geojson\.types/g, '../entities/geojson.types'],
    [/\.\/field-history\.entity/g, '../entities/field-history.entity'],
    [/\.\/operation\.entity/g, '../entities/operation.entity'],
    [/\.\/equipment\.entity/g, '../entities/equipment.entity'],
    [/\.\/equipment-utilization\.entity/g, '../entities/equipment-utilization.entity'],
    [/\.\/notification\.entity/g, '../entities/notification.entity'],
    [/\.\/activity\.entity/g, '../entities/activity.entity'],
    [/\.\/crop-type\.entity/g, '../entities/crop-type.entity'],
    [/\.\/operation-type\.entity/g, '../entities/operation-type.entity'],
    [/\.\/worker-invite\.entity/g, '../entities/worker-invite.entity'],
    [/\.\/dto\//g, '../dto/'],
    [/\.\.\/activity\/activity\.service/g, './activity'],
    [/\.\.\/notifications\/notifications\.service/g, './notifications'],
    [/\.\.\/operation-type\/operation-type\.service/g, './operation-type'],
    [/\.\.\/crop-type\/crop-type\.service/g, './crop-type'],
    [/\.\.\/field\/field\.service/g, './field'],
    [/\.\.\/field-geometry\/field-geometry\.service/g, './field-geometry'],
    [/\.\.\/field-geometry\/document-extraction\.service/g, './document-extraction'],
    [/\.\.\/auth\/auth\.service/g, './auth'],
  ];
  for (const [re, rep] of importFixes) {
    content = content.replace(re, rep);
  }

  const repoInject = [];
  const ctorMatch = content.match(
    /constructor\s*\(([\s\S]*?)\)\s*\{\s*\}/,
  );
  if (ctorMatch) {
    const ctorBody = ctorMatch[1];
    const repoRe =
      /@InjectRepository\((\w+)\)\s*\n?\s*private readonly (\w+):\s*Repository<\1>/g;
    let m;
    while ((m = repoRe.exec(ctorBody)) !== null) {
      repoInject.push({ entity: m[1], prop: m[2] });
    }
    const svcRe =
      /private readonly (\w+):\s*(\w+Service)/g;
    const svcInject = [];
    while ((m = svcRe.exec(ctorBody)) !== null) {
      svcInject.push({ prop: m[1], type: m[2] });
    }
    content = content.replace(/constructor\s*\([\s\S]*?\)\s*\{\s*\}\s*\n/, '');

    let helpers = '';
    if (repoInject.length) {
      helpers += `
  private async _repos() {
    const ds = await getDataSource();
    return {
${repoInject
  .map((r) => `      ${r.prop}: ds.getRepository(${r.entity}),`)
  .join('\n')}
    };
  }
`;
      for (const r of repoInject) {
        const re = new RegExp(`this\\.${r.prop}\\b`, 'g');
        content = content.replace(
          re,
          `(await this._repos()).${r.prop}`,
        );
      }
    }
    for (const s of svcInject) {
      const short = s.type.replace('Service', '');
      const camel =
        serviceSingletonName[short] ??
        s.type[0].toLowerCase() + s.type.slice(1);
      content = content.replace(
        new RegExp(`this\\.${s.prop}\\b`, 'g'),
        camel,
      );
    }
    content = content.replace(
      /(export class \w+Service \{)\n/,
      `$1${helpers}\n`,
    );
  }

  content = content.replace(
    /export class (\w+Service)/,
    `import { getDataSource } from '../db/data-source';\n${
      usedErrors.size
        ? `import { ${[...usedErrors].join(', ')} } from '../http/errors';\n`
        : ''
    }\nclass $1`,
  );

  const className = content.match(/class (\w+Service)/)?.[1];
  if (className) {
    content += `\nexport const ${exportName} = new ${className}();\n`;
  }

  return content;
}

fs.mkdirSync(outDir, { recursive: true });

for (const [rel, out] of Object.entries(serviceMap)) {
  if (!out) continue;
  const src = path.join(nestSrc, rel);
  const raw = fs.readFileSync(src, 'utf8');
  const ported = transform(raw, out);
  fs.writeFileSync(path.join(outDir, out), ported);
  console.log('wrote', out);
}