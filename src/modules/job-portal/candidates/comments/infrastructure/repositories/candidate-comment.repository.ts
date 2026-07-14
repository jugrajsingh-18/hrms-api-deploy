import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { CandidateCommentQueryDto } from '../../dto/candidate-comment-query.dto';
import { CandidateCommentEntity } from '../entities/candidate-comment.entity';

@Injectable()
export class CandidateCommentRepository {
  constructor(
    @InjectRepository(CandidateCommentEntity)
    private readonly commentRepository: Repository<CandidateCommentEntity>,
  ) {}

  create(entity: CandidateCommentEntity): Promise<CandidateCommentEntity> {
    return this.commentRepository.save(entity);
  }

  findById(
    candidateId: string,
    commentId: string,
  ): Promise<CandidateCommentEntity | null> {
    return this.commentRepository
      .createQueryBuilder('comment')
      .where('comment.id = :commentId', { commentId })
      .andWhere('comment.candidate_id = :candidateId', { candidateId })
      .andWhere('comment.deleted_at IS NULL')
      .getOne();
  }

  findAllByCandidateId(
    candidateId: string,
    query: CandidateCommentQueryDto,
  ): Promise<CandidateCommentEntity[]> {
    const queryBuilder = this.commentRepository
      .createQueryBuilder('comment')
      .where('comment.candidate_id = :candidateId', { candidateId })
      .andWhere('comment.deleted_at IS NULL');

    if (query.createdBy) {
      queryBuilder.andWhere('comment.created_by = :createdBy', {
        createdBy: query.createdBy,
      });
    }

    if (query.createdAt) {
      const createdAtStart = new Date(query.createdAt);
      const createdAtEnd = new Date(createdAtStart);
      createdAtEnd.setUTCDate(createdAtEnd.getUTCDate() + 1);
      queryBuilder
        .andWhere('comment.created_at >= :createdAtStart', { createdAtStart })
        .andWhere('comment.created_at < :createdAtEnd', { createdAtEnd });
    }

    return queryBuilder
      .orderBy('comment.created_at', 'DESC')
      .addOrderBy('comment.id', 'DESC')
      .getMany();
  }

  countByCandidateId(candidateId: string): Promise<number> {
    return this.commentRepository
      .createQueryBuilder('comment')
      .where('comment.candidate_id = :candidateId', { candidateId })
      .andWhere('comment.deleted_at IS NULL')
      .getCount();
  }

  async update(
    commentId: string,
    partial: Partial<CandidateCommentEntity>,
  ): Promise<void> {
    await this.commentRepository.update(
      commentId,
      partial as QueryDeepPartialEntity<CandidateCommentEntity>,
    );
  }

  async softDelete(commentId: string, deletedBy: string): Promise<void> {
    await this.commentRepository.update(commentId, { deletedBy, updatedBy: deletedBy });
    await this.commentRepository.softDelete(commentId);
  }
}
