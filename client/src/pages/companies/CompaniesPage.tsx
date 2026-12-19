import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, EmptyState, Input, Skeleton } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { useCompanies } from '../../features/companies/api'
import { CompanyForm } from '../../features/companies/CompanyForms'
import { stageLabel } from '../../utils/format'

export function CompaniesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('q') ?? ''
  const { data, isPending, isError } = useCompanies(search)
  const [adding, setAdding] = useState(false)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Companies</h1>
          <p className="text-sm text-text-muted">Companies you are researching, including those without open roles.</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <Button variant="secondary" size="sm" onClick={() => setAdding((open) => !open)} aria-expanded={adding}>
            {adding ? 'Close' : 'Add company'}
          </Button>
        <div className="w-full sm:w-72">
          <Input
            type="search"
            aria-label="Search companies"
            placeholder="Name, industry or city"
            value={search}
            onChange={(event) => {
              const value = event.target.value
              setSearchParams(value ? { q: value } : {}, { replace: true })
            }}
          />
        </div>
        </div>
      </header>

      {adding ? (
        <Card>
          <CardHeader>
            <CardTitle>New company</CardTitle>
          </CardHeader>
          <CardBody>
            <CompanyForm onDone={() => setAdding(false)} />
          </CardBody>
        </Card>
      ) : null}

      {isError ? (
        <EmptyState title="Could not load companies" description="Try again in a moment." />
      ) : isPending ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-36" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState title="No companies match your search" description="Check the spelling or try a city or industry." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.map((company) => (
            <li key={company.id}>
              <Card className="h-full transition-colors hover:border-border-strong">
                <CardBody className="flex h-full flex-col gap-3">
                  <div className="flex flex-col gap-0.5">
                    <Link to={`/companies/${company.id}`} className="font-medium hover:underline">
                      {company.name}
                    </Link>
                    <span className="text-sm text-text-muted">{company.industry}</span>
                  </div>
                  <p className="line-clamp-2 text-sm text-text-muted">{company.description}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                    <Badge>{stageLabel(company.stage)}</Badge>
                    <Badge>
                      <Icon name="mapPin" size={12} /> {company.location}
                    </Badge>
                    <Badge variant={company.openJobsCount > 0 ? 'success' : 'neutral'}>
                      {company.openJobsCount} open {company.openJobsCount === 1 ? 'role' : 'roles'}
                    </Badge>
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
