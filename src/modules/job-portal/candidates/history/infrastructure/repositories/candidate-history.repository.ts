import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CandidateHistoryQueryDto,
  CandidateHistorySortOrder,
} from '../../dto/candidate-history-query.dto';
import { CandidateHistoryEntity } from '../entities/candidate-history.entity';

@Injectable()
export class CandidateHistoryRepository {
  constructor(
    @InjectRepository(CandidateHistoryEntity)
    private readonly historyRepository: Repository<CandidateHistoryEntity>,
  ) {}

  create(entity: CandidateHistoryEntity): Promise<CandidateHistoryEntity> {
    return this.historyRepository.save(entity);
  }

  findAllByCandidateId(
    candidateId: string,
    query: CandidateHistoryQueryDto,
  ): Promise<CandidateHistoryEntity[]> {
    const queryBuilder = this.buildFilteredQuery(query).andWhere(
      'history.candidate_id = :candidateId',
      { candidateId },
    );

    return this.applySorting(queryBuilder, query).getMany();
  }

  findAll(query: CandidateHistoryQueryDto): Promise<CandidateHistoryEntity[]> {
    return this.applySorting(this.buildFilteredQuery(query), query).getMany();
  }

  private buildFilteredQuery(query: CandidateHistoryQueryDto) {
    const queryBuilder =
      this.historyRepository
        .createQueryBuilder('history')
        .where('history.deleted_at IS NULL');

    if (query.action) {
      queryBuilder.andWhere('history.action ILIKE :action', {
        action: query.action.trim(),
      });
    }

    if (query.createdBy) {
      queryBuilder.andWhere('history.created_by = :createdBy', {
        createdBy: query.createdBy,
      });
    }

    if (query.createdAt) {
      const createdAtStart = new Date(query.createdAt);
      const createdAtEnd = new Date(createdAtStart);
      createdAtEnd.setUTCDate(createdAtEnd.getUTCDate() + 1);
      queryBuilder
        .andWhere('history.created_at >= :createdAtStart', { createdAtStart })
        .andWhere('history.created_at < :createdAtEnd', { createdAtEnd });
    }

    return queryBuilder;
  }

  private applySorting(
    queryBuilder: ReturnType<Repository<CandidateHistoryEntity>['createQueryBuilder']>,
    query: CandidateHistoryQueryDto,
  ) {
    const sortOrder = query.sortOrder ?? CandidateHistorySortOrder.DESC;
    return queryBuilder
      .orderBy('history.created_at', sortOrder)
      .addOrderBy('history.id', sortOrder);
  }
}
