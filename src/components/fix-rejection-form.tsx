"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Container from "@cloudscape-design/components/container";
import DatePicker from "@cloudscape-design/components/date-picker";
import Form from "@cloudscape-design/components/form";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import Select from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import { importFixedRowAction } from "@/app/import-rejections/actions";
import { toRawRow, type CsvColumn, type RawRow } from "@/lib/csv-import";
import type { OpenRejection } from "@/lib/queries";
import type { FixResult } from "@/lib/rejection-service";
import { matchEnum, parseDate, PRIORITIES, STATUSES } from "@/lib/work-order";
import { useFollow } from "./use-navigate";

type FieldErrors = Extract<FixResult, { ok: false }>["fieldErrors"];

/** Pre-fills the form, tidying what the import would have tidied. Unusable choices are left blank. */
function initialValues(raw: RawRow, technicians: string[]): RawRow {
  return {
    ...raw,
    priority: matchEnum(raw.priority, PRIORITIES) ?? "",
    status: matchEnum(raw.status, STATUSES) ?? "",
    assigned_to: matchEnum(raw.assigned_to, technicians) ?? "",
    created: parseDate(raw.created) ?? "",
    due: parseDate(raw.due) ?? "",
  };
}

export function FixRejectionForm({ rejection, technicians }: { rejection: OpenRejection; technicians: string[] }) {
  const router = useRouter();
  const onFollow = useFollow();
  const [pending, startTransition] = useTransition();

  const original = toRawRow(rejection.raw);
  const [values, setValues] = useState<RawRow>(() => initialValues(original, technicians));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();

  const set = (key: CsvColumn, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    setFormError(undefined);
    startTransition(async () => {
      const result = await importFixedRowAction(rejection.id, values);
      if (result.ok) {
        router.push(`/work-orders/${result.id}?created=1`);
        return;
      }
      setErrors(result.fieldErrors);
      setFormError(result.formError ?? "Fix the highlighted fields and try again.");
    });
  };

  const field = (key: CsvColumn, label: string) => ({
    label,
    errorText: errors[key],
    constraintText: `In the file: ${original[key] || "(blank)"}`,
  });

  const select = (key: CsvColumn, options: readonly string[], blankLabel?: string) => {
    const all = [
      ...(blankLabel ? [{ value: "", label: blankLabel }] : []),
      ...options.map((o) => ({ value: o, label: o })),
    ];
    return (
      <Select
        placeholder="Choose a value"
        options={all}
        selectedOption={all.find((o) => o.value === values[key]) ?? null}
        onChange={({ detail }) => set(key, detail.selectedOption.value ?? "")}
      />
    );
  };

  const datePicker = (key: "created" | "due", label: string) => (
    <DatePicker
      value={values[key]}
      placeholder="YYYY/MM/DD"
      openCalendarAriaLabel={(d) => `Choose ${label}` + (d ? `, selected ${d}` : "")}
      onChange={({ detail }) => set(key, detail.value)}
    />
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      noValidate
    >
      <Form
        header={
          <Header variant="h1" description={`${rejection.filename}, row ${rejection.rowNumber}`}>
            Fix rejected row
          </Header>
        }
        errorText={formError}
        actions={
          <SpaceBetween direction="horizontal" size="xs">
            <Button formAction="none" variant="link" href="/" onFollow={onFollow}>
              Cancel
            </Button>
            <Button variant="primary" loading={pending}>
              Import work order
            </Button>
          </SpaceBetween>
        }
      >
        <SpaceBetween size="l">
          <Alert type="warning" header="Why this row was rejected">
            <ul>
              {rejection.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </Alert>
          <Container header={<Header variant="h2">Customer and issue</Header>}>
            <SpaceBetween size="l">
              <ColumnLayout columns={3}>
                <FormField {...field("id", "ID")}>
                  <Input value={values.id} placeholder="WO-1234" onChange={({ detail }) => set("id", detail.value)} />
                </FormField>
                <FormField {...field("customer", "Customer")}>
                  <Input value={values.customer} onChange={({ detail }) => set("customer", detail.value)} />
                </FormField>
                <FormField {...field("town", "Town")}>
                  <Input value={values.town} onChange={({ detail }) => set("town", detail.value)} />
                </FormField>
              </ColumnLayout>
              <FormField {...field("issue", "Issue")}>
                <Textarea value={values.issue} rows={3} onChange={({ detail }) => set("issue", detail.value)} />
              </FormField>
            </SpaceBetween>
          </Container>

          <Container header={<Header variant="h2">Scheduling</Header>}>
            <ColumnLayout columns={2}>
              <FormField {...field("priority", "Priority")}>{select("priority", PRIORITIES)}</FormField>
              <FormField {...field("status", "Status")}>{select("status", STATUSES)}</FormField>
              <FormField {...field("assigned_to", "Technician")}>
                {select("assigned_to", technicians, "Unassigned")}
              </FormField>
              <div />
              <FormField {...field("created", "Created date")}>{datePicker("created", "created date")}</FormField>
              <FormField {...field("due", "Due date")}>{datePicker("due", "due date")}</FormField>
            </ColumnLayout>
          </Container>
        </SpaceBetween>
      </Form>
    </form>
  );
}
