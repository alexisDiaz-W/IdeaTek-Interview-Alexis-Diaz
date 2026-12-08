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
import Select, { type SelectProps } from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import { createWorkOrderAction, updateWorkOrderAction } from "@/app/work-orders/actions";
import { validateWorkOrderInput, type FieldErrors, type WorkOrderInput } from "@/lib/validation";
import { PRIORITIES, type Priority } from "@/lib/work-order";
import type { TechnicianOption, WorkOrderDetail } from "@/lib/work-order-service";
import { useFollow } from "./use-navigate";

interface FormValues {
  customer: string;
  town: string;
  issue: string;
  priority: Priority | "";
  assignedToUserId: number | null;
  createdDate: string;
  dueDate: string;
}

const UNASSIGNED: SelectProps.Option = { value: "", label: "Unassigned" };

type Props =
  | { mode: "create"; technicians: TechnicianOption[]; today: string }
  | { mode: "edit"; technicians: TechnicianOption[]; workOrder: WorkOrderDetail };

export function WorkOrderForm(props: Props) {
  const router = useRouter();
  const onFollow = useFollow();
  const [pending, startTransition] = useTransition();

  const initial: FormValues =
    props.mode === "edit"
      ? {
          customer: props.workOrder.customer,
          town: props.workOrder.town,
          issue: props.workOrder.issue,
          priority: props.workOrder.priority,
          assignedToUserId: props.workOrder.assignedToUserId,
          createdDate: props.workOrder.createdDate,
          dueDate: props.workOrder.dueDate,
        }
      : {
          customer: "",
          town: "",
          issue: "",
          priority: "",
          assignedToUserId: null,
          createdDate: props.today,
          dueDate: "",
        };

  const [values, setValues] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  // Validate live only after the first submit attempt, so users aren't shouted at while typing.
  const [submitted, setSubmitted] = useState(false);

  const currentStatus = props.mode === "edit" ? props.workOrder.status : "New";
  const validate = (v: FormValues) => {
    const result = validateWorkOrderInput(v, currentStatus);
    return result.ok ? {} : result.fieldErrors;
  };

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    setSaved(false);
    if (submitted) setErrors(validate(next));
  };

  const submit = () => {
    setSubmitted(true);
    setFormError(undefined);
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    startTransition(async () => {
      const input = values as WorkOrderInput;
      const result =
        props.mode === "create"
          ? await createWorkOrderAction(input)
          : await updateWorkOrderAction(props.workOrder.id, input);
      if (!result.ok) {
        setErrors(result.fieldErrors);
        setFormError(result.formError ?? "Fix the highlighted fields and try again.");
        return;
      }
      if (props.mode === "create") {
        router.push(`/work-orders/${result.id}?created=1`);
      } else {
        setSaved(true);
        setSubmitted(false);
        router.refresh();
      }
    });
  };

  const techOptions: SelectProps.Option[] = [
    UNASSIGNED,
    ...props.technicians
      .filter((t) => t.active || t.id === values.assignedToUserId)
      .map((t) => ({ value: String(t.id), label: t.active ? t.name : `${t.name} (inactive)` })),
  ];
  const priorityOptions = PRIORITIES.map((p) => ({ value: p, label: p }));
  const selected = (options: SelectProps.Option[], value: string) => options.find((o) => o.value === value) ?? null;

  const title = props.mode === "create" ? "Create work order" : "Details";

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
          <Header
            variant={props.mode === "create" ? "h1" : "h2"}
            description={props.mode === "create" ? "New work orders start in New status." : undefined}
          >
            {title}
          </Header>
        }
        errorText={formError}
        actions={
          <SpaceBetween direction="horizontal" size="xs">
            <Button formAction="none" variant="link" href="/" onFollow={onFollow}>
              {props.mode === "create" ? "Cancel" : "Back to list"}
            </Button>
            <Button variant="primary" loading={pending}>
              {props.mode === "create" ? "Create work order" : "Save changes"}
            </Button>
          </SpaceBetween>
        }
      >
        <SpaceBetween size="l">
          {saved && (
            <Alert type="success" dismissible onDismiss={() => setSaved(false)}>
              Changes saved.
            </Alert>
          )}
          <Container header={<Header variant="h2">Customer and issue</Header>}>
            <SpaceBetween size="l">
              <ColumnLayout columns={2}>
                <FormField label="Customer" errorText={errors.customer}>
                  <Input value={values.customer} onChange={({ detail }) => set("customer", detail.value)} />
                </FormField>
                <FormField label="Town" errorText={errors.town}>
                  <Input value={values.town} onChange={({ detail }) => set("town", detail.value)} />
                </FormField>
              </ColumnLayout>
              <FormField label="Issue" errorText={errors.issue}>
                <Textarea value={values.issue} rows={3} onChange={({ detail }) => set("issue", detail.value)} />
              </FormField>
            </SpaceBetween>
          </Container>

          <Container header={<Header variant="h2">Scheduling</Header>}>
            <ColumnLayout columns={2}>
              <FormField label="Priority" errorText={errors.priority}>
                <Select
                  placeholder="Choose a priority"
                  selectedOption={selected(priorityOptions, values.priority)}
                  options={priorityOptions}
                  onChange={({ detail }) => set("priority", detail.selectedOption.value as Priority)}
                />
              </FormField>
              <FormField
                label="Technician"
                errorText={errors.assignedToUserId}
                description={
                  currentStatus === "Completed"
                    ? "Completed work orders must keep a technician."
                    : "Required before the work order can be Completed."
                }
              >
                <Select
                  selectedOption={selected(techOptions, values.assignedToUserId == null ? "" : String(values.assignedToUserId))}
                  options={techOptions}
                  onChange={({ detail }) =>
                    set("assignedToUserId", detail.selectedOption.value ? Number(detail.selectedOption.value) : null)
                  }
                />
              </FormField>
              <FormField label="Created date" errorText={errors.createdDate} constraintText="YYYY/MM/DD">
                <DatePicker
                  value={values.createdDate}
                  placeholder="YYYY/MM/DD"
                  openCalendarAriaLabel={(d) => "Choose created date" + (d ? `, selected ${d}` : "")}
                  onChange={({ detail }) => set("createdDate", detail.value)}
                />
              </FormField>
              <FormField label="Due date" errorText={errors.dueDate} constraintText="YYYY/MM/DD">
                <DatePicker
                  value={values.dueDate}
                  placeholder="YYYY/MM/DD"
                  isDateEnabled={(d) => !values.createdDate || toIso(d) >= values.createdDate}
                  openCalendarAriaLabel={(d) => "Choose due date" + (d ? `, selected ${d}` : "")}
                  onChange={({ detail }) => set("dueDate", detail.value)}
                />
              </FormField>
            </ColumnLayout>
          </Container>
        </SpaceBetween>
      </Form>
    </form>
  );
}

function toIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
