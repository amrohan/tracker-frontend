import { HttpClient } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AggregationType, Field, FieldType, FieldTypeInfo, FilterOperator, ValueKind } from './models';

/** Server-published field-type catalog. Operators, aggregations and conversions are never hardcoded in the UI. */
@Service()
export class FieldTypeCatalog {
  private readonly http = inject(HttpClient);
  readonly types = signal<FieldTypeInfo[]>([]);
  private readonly byType = computed(() => new Map(this.types().map((t) => [t.type, t] as const)));

  async load(): Promise<void> {
    if (this.types().length) return;
    try {
      this.types.set(await firstValueFrom(this.http.get<FieldTypeInfo[]>('/api/meta/field-types')));
    } catch {
      /* the API may be starting; screens degrade gracefully and retry via ensure() */
    }
  }

  info(type: FieldType): FieldTypeInfo | undefined { return this.byType().get(type); }
  kind(type: FieldType): ValueKind | undefined { return this.info(type)?.kind; }
  kindFor(field: Pick<Field, 'type' | 'config'>): ValueKind | undefined {
    if (field.type === 'lookup' || field.type === 'rollup') {
      if (field.type === 'rollup' && field.config.rollupAggregation === 'count') return 'number';
      return field.config.computedValueKind ?? (field.type === 'lookup' && field.config.relationIsMultiple
        ? 'multiChoice' : undefined);
    }
    if (field.type !== 'formula') return this.kind(field.type);
    switch (field.config.formulaResultType) {
      case 'text': return 'text';
      case 'boolean': return 'boolean';
      case 'date': return 'date';
      case 'dateTime': return 'dateTime';
      default: return 'number';
    }
  }
  operators(type: FieldType): FilterOperator[] { return this.info(type)?.operators ?? []; }
  operatorsFor(field: Pick<Field, 'type' | 'config'>): FilterOperator[] {
    const kind = this.kindFor(field);
    return kind ? this.operatorsForKind(kind) : [];
  }
  aggregations(type: FieldType): AggregationType[] { return this.info(type)?.aggregations ?? []; }
  aggregationsFor(field: Pick<Field, 'type' | 'config'>): AggregationType[] {
    if (field.type === 'lookup' || field.type === 'rollup') {
      const kind = this.kindFor(field);
      if (kind === 'number') return ['count', 'sum', 'average', 'min', 'max'];
      if (kind === 'date' || kind === 'dateTime') return ['count', 'min', 'max'];
      return ['count'];
    }
    if (field.type !== 'formula') return this.aggregations(field.type);
    return field.config.formulaResultType === 'number' ? this.aggregations(field.type) : ['count'];
  }
  sortable(type: FieldType): boolean { return this.info(type)?.sortable ?? false; }
  sortableFor(field: Pick<Field, 'type' | 'config'>): boolean {
    if (field.type === 'formula') return true;
    if (field.type === 'lookup' || field.type === 'rollup')
      return this.kindFor(field) !== 'multiChoice' && this.kindFor(field) !== undefined;
    return this.sortable(field.type);
  }
  convertibleTo(type: FieldType): FieldType[] { return this.info(type)?.convertibleTo ?? []; }

  private operatorsForKind(kind: ValueKind): FilterOperator[] {
    const type = this.types().find((item) => item.kind === kind);
    return type?.operators ?? [];
  }
}
